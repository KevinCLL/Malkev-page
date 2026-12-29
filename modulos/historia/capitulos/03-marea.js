// 03-marea.js · «La segunda parte». Primera Voz, la ciudad del Coro: tres cúpulas que se afinan de oído, una que falta y una sonda que lleva veintinueve ciclos sin decir nada.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { quien } from '../historia/voces.js';
import { tubo } from '../motor/formas.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = k => k * k * (3 - 2 * k), giroA = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const MAR = -0.8, COMPAS = 7.3, PULSO = COMPAS / 8, hz = m => 440 * 2 ** ((m - 69) / 12);
/** Dónde está enganchado el cabo en el casco de una cúpula suelta, y a cuántos metros del noray hay que tirar para que las dos notas sean la misma. */
const GANCHO = V(4.55, 0.25, 1.05), TIRA = { este: 4.4, oeste: 3.2, norte: 3.6 };

// ——— la pieza ———
/** Cada compás: [pulso, voz, nota (MIDI), pulsos, fuerza]. Voces: g el grave · p la primera · r la de la risa · o el órgano · e, w, n las tres cúpulas · c vidrio, muy arriba. En toda la segunda parte no suena ni un la. */
const SEGUNDA = [
  [[0, 'g', 36, 7, 0.8], [3, 'p', 43, 5, 0.5]],
  [[0, 'g', 35, 7.5, 0.8], [1, 'p', 50, 4, 0.6], [3, 'o', 55, 4, 0.4], [3.5, 'o', 59, 4, 0.4], [4, 'r', 62, 4, 0.5]],
  [[0, 'g', 40, 7.5, 0.8], [0.5, 'o', 52, 6, 0.45], [1, 'o', 59, 5.5, 0.4], [2, 'p', 55, 5, 0.7], [4, 'r', 59, 3.5, 0.6], [5, 'o', 64, 3, 0.4]],
  [[0, 'g', 41, 7.5, 0.85], [0.5, 'o', 53, 6, 0.45], [1, 'o', 60, 6, 0.45], [2, 'p', 48, 5, 0.7], [2.5, 'r', 67, 3, 0.5], [4, 'c', 76, 1.6, 0.8], [5, 'c', 72, 2.4, 0.8]],
  [[0, 'g', 40, 7.5, 0.85], [0, 'p', 55, 6, 0.8], [0.5, 'o', 60, 5, 0.5], [1, 'o', 64, 5, 0.5], [2, 'r', 67, 5, 0.7], [3, 'o', 72, 3, 0.4], [5, 'o', 67, 2.5, 0.4]],
  [[0, 'g', 38, 7.5, 0.9], [0, 'w', 38, 7, 0.7], [0.5, 'o', 53, 6, 0.5], [1, 'p', 50, 6, 0.8], [1.5, 'o', 60, 5, 0.5], [3, 'r', 65, 4.5, 0.75], [4, 'c', 77, 1.6, 0.8], [5, 'c', 74, 2.4, 0.8]],
  [[0, 'g', 43, 7.5, 0.95], [0, 'e', 43, 7.5, 0.8], [1, 'o', 55, 6, 0.55], [1.5, 'o', 62, 6, 0.5], [2, 'w', 38, 6, 0.8], [2, 'p', 59, 5.5, 0.85], [3, 'r', 67, 5, 0.8], [4, 'n', 47, 4, 0.9], [5, 'o', 71, 2.5, 0.45]],
  [[0, 'g', 36, 7.5, 1], [0, 'p', 60, 4, 0.9], [0, 'o', 55, 6, 0.6], [0.5, 'o', 60, 6, 0.6], [1, 'o', 64, 6, 0.6], [1, 'e', 43, 6.5, 0.8], [2, 'r', 72, 5, 0.85], [4, 'p', 64, 4, 0.9], [4, 'c', 76, 1.6, 1], [5, 'c', 72, 2.4, 1]],
  [[0, 'g', 40, 6.4, 1.1], [0, 'e', 43, 0, 0], [0, 'n', 47, 6.2, 1], [0, 'p', 56, 6, 1], [0.5, 'o', 56, 5.6, 0.7], [1, 'o', 62, 5.2, 0.7], [1.5, 'r', 71, 4.6, 1], [2, 'o', 64, 4.4, 0.7], [3, 'o', 68, 3.4, 0.7], [4, 'o', 74, 2.4, 0.7], [4.5, 'o', 76, 1.9, 0.7]],
  [[0.6, 'c', 76, 2, 1.1], [2, 'c', 72, 3, 1.1]],
];
/** La tercera empieza donde acaba la segunda: con la nota que faltaba. Ocho compases que vuelven a empezar. */
const TERCERA = [
  [[0, 'g', 41, 7.5, 0.9], [0, 'p', 57, 6, 0.9], [0.5, 'o', 60, 6, 0.5], [1, 'o', 64, 6, 0.5], [2, 'r', 69, 5, 0.8], [3, 'c', 76, 1.4, 0.9], [4, 'c', 72, 1.4, 0.9], [5, 'c', 69, 3, 1]],
  [[0, 'g', 36, 7.5, 0.9], [0, 'e', 43, 7, 0.7], [0.5, 'o', 55, 6, 0.5], [1, 'p', 60, 6, 0.8], [2, 'o', 64, 5, 0.5], [3, 'r', 67, 4.5, 0.75], [5, 'c', 79, 2.5, 0.7]],
  [[0, 'g', 38, 7.5, 0.9], [0, 'w', 38, 7, 0.7], [0.5, 'o', 57, 6, 0.5], [1, 'p', 53, 6, 0.8], [1.5, 'o', 60, 5, 0.5], [3, 'r', 69, 4.5, 0.75], [4, 'c', 77, 1.6, 0.8], [5, 'c', 74, 2.4, 0.8]],
  [[0, 'g', 45, 7.5, 0.8], [0.5, 'o', 57, 6, 0.5], [1, 'o', 60, 6, 0.45], [2, 'p', 64, 5, 0.75], [4, 'r', 72, 3.5, 0.7], [5, 'c', 81, 2.5, 0.7]],
  [[0, 'g', 41, 7.5, 0.95], [0.5, 'o', 53, 6, 0.5], [1, 'p', 64, 2, 0.95], [2, 'o', 60, 5, 0.5], [3.2, 'p', 60, 1.8, 0.9], [5, 'p', 57, 3, 0.95], [5.5, 'o', 69, 2.5, 0.5]],
  [[0, 'g', 40, 7.5, 0.9], [0, 'e', 43, 7, 0.7], [0.5, 'o', 55, 6, 0.5], [1, 'o', 60, 6, 0.5], [2, 'r', 72, 5, 0.8], [3, 'p', 55, 4.5, 0.75], [5, 'c', 76, 2.5, 0.7]],
  [[0, 'g', 38, 7.5, 0.9], [0, 'w', 38, 7, 0.7], [0.5, 'o', 53, 6, 0.5], [1, 'o', 57, 6, 0.5], [2, 'r', 65, 5, 0.8], [3, 'o', 72, 4, 0.45], [4, 'p', 57, 3.5, 0.8], [5, 'c', 74, 2.4, 0.7]],
  [[0, 'g', 43, 7.5, 0.95], [0, 'e', 43, 7, 0.7], [0.5, 'o', 55, 6, 0.5], [1, 'n', 47, 6.5, 0.8], [2, 'w', 38, 5.5, 0.7], [2.5, 'r', 71, 4.5, 0.8], [3, 'o', 62, 4, 0.5], [5, 'p', 59, 2.5, 0.8]],
];
const COLOR = { g: 'azul', p: 'cian', r: 'magenta', o: 'ambar', e: 'azul', w: 'magenta', n: 'cian', c: 'cian' };

/** Quién suena y cómo. Se apoya en el sonido del motor: sus dos caminos, el seco y el de la sala. */
function crearVoces(son, donde) {
  function toca({ f0, de = f0, seg, fuerza, en, ataque = 1, cola = 1.8, par, vibra = 0, corte = 6, eco = 0.8, aire = 0, retraso = 0 }) {
    if (!son.vivo) return; const c = son.ctx, t = c.currentTime + 0.03 + retraso, fin = t + seg + cola * 2.6, g = c.createGain(), fl = c.createBiquadFilter(), p = c.createStereoPanner(), e = c.createGain();
    p.pan.value = donde(en); fl.type = 'lowpass'; fl.Q.value = 0.6; fl.frequency.setValueAtTime(f0 * corte * 0.35, t); fl.frequency.linearRampToValueAtTime(f0 * corte, t + ataque * 1.5); fl.frequency.setTargetAtTime(f0 * corte * 0.4, t + seg, cola * 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fuerza * 0.72, t + ataque * 0.6); g.gain.linearRampToValueAtTime(fuerza, t + ataque * 1.5); g.gain.setTargetAtTime(0, t + Math.max(seg, ataque * 1.5), cola * 0.42);
    fl.connect(g); g.connect(p); p.connect(son.seco); e.gain.value = eco; p.connect(e); e.connect(son.eco);
    let tiembla = null; if (vibra) { const l = c.createOscillator(); tiembla = c.createGain(); l.frequency.value = 4.3; tiembla.gain.setValueAtTime(0, t); tiembla.gain.linearRampToValueAtTime(f0 * vibra, t + Math.min(seg, ataque + 1.6)); l.connect(tiembla); l.start(t); l.stop(fin); }
    for (const [m, v, forma = 'sine', des = 0] of par) { const o = c.createOscillator(), a = c.createGain(); o.type = forma; o.detune.value = des; o.frequency.setValueAtTime(de * m, t); if (de !== f0) o.frequency.exponentialRampToValueAtTime(f0 * m, t + Math.min(1.1, seg * 0.35)); if (tiembla) { const q = c.createGain(); q.gain.value = m; tiembla.connect(q); q.connect(o.frequency); } a.gain.value = v; o.connect(a); a.connect(fl); o.start(t); o.stop(fin); }
    if (aire) { const b = c.createBufferSource(), h = c.createBiquadFilter(), a = c.createGain(); b.buffer = son.blanco; b.loop = true; h.type = 'bandpass'; h.frequency.value = f0 * 3; h.Q.value = 2.5; a.gain.setValueAtTime(aire * fuerza, t); a.gain.setTargetAtTime(aire * fuerza * 0.12, t + 0.05, 0.12); a.gain.setTargetAtTime(0, t + seg, 0.2); b.connect(h); h.connect(a); a.connect(p); b.start(t, Math.random()); b.stop(fin); }
  }
  const canta = (graveza) => (f0, seg, f, en, o = {}) => toca({ f0, de: f0 * 0.943, seg, fuerza: 0.17 * f * graveza, en, ataque: 0.95, cola: 1.7, vibra: 0.0075, corte: 7, eco: 0.9, par: [[1, 0.55, 'triangle', -4], [1, 0.5, 'triangle', 5], [2, 0.2], [3, 0.07]], ...o });
  const cupula = (f0, seg, f, en, o = {}) => toca({ f0, seg, fuerza: 0.15 * f, en, ataque: 1.7, cola: 2.4, corte: 5, eco: 1, par: [[1, 0.6, 'triangle'], [2, 0.34], [3, 0.12], [4, 0.05]], ...o });
  return {
    g: canta(1.25), p: canta(1), r: canta(0.72), e: cupula, w: cupula, n: cupula,
    o: (f0, seg, f, en, o = {}) => toca({ f0, seg, fuerza: 0.085 * f, en, ataque: 0.22, cola: 1.1, corte: 9, eco: 0.8, aire: 0.5, vibra: 0.002, par: [[1, 0.7], [2, 0.3], [3, 0.13], [4, 0.05]], ...o }),
    c: (f0, seg, f, en, o = {}) => toca({ f0, seg: Math.min(seg, 0.35), fuerza: 0.06 * f, en, ataque: 0.02, cola: 2.6, corte: 12, eco: 1, par: [[1, 0.8], [2.01, 0.22], [3.03, 0.08], [5.2, 0.025]], ...o }),
    /** El cabo y la cúpula a la vez. Si no son la misma nota, laten: tantos golpes por segundo como hercios las separan. */
    par() { if (!son.vivo) return null; const c = son.ctx, t = c.currentTime, g = c.createGain(), fl = c.createBiquadFilter(), p = c.createStereoPanner(), e = c.createGain(), os = []; g.gain.value = 0; fl.type = 'lowpass'; fl.frequency.value = 1100; fl.connect(g); g.connect(p); p.connect(son.seco); e.gain.value = 0.35; p.connect(e); e.connect(son.eco); for (const k of [0, 1]) for (const [m, v] of [[1, 0.62], [2, 0.24], [3, 0.09]]) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = 200 * m; a.gain.value = v * 0.5; o.connect(a); a.connect(fl); o.start(t); os.push([o, k, m]); }
      return { pon(f0, mal, v, en) { const t = c.currentTime; for (const [o, k, m] of os) o.frequency.setTargetAtTime(Math.max(30, f0 + k * mal) * m, t, 0.07); g.gain.setTargetAtTime(v, t, 0.15); p.pan.setTargetAtTime(donde(en), t, 0.1); }, para() { g.gain.setTargetAtTime(0, c.currentTime, 0.3); setTimeout(() => { for (const [o] of os) try { o.stop(); o.disconnect(); } catch { /* ya parado */ } }, 2200); } }; },
  };
}

/** Un cabo de amarre recogido en el suelo, como se recoge lo que no va a hacer falta. */
function adujar(S, en) {
  const p = [], n = 3.4, paso = 18; for (let i = 0; i <= n * paso; i++) { const a = i / paso * TAU, k = i / (n * paso), r = 0.335 + 0.018 * Math.sin(a * 2.3); p.push(V(Math.cos(a) * r, 0.045 + 0.072 * Math.min(2.6, Math.floor(i / paso) + lim((i % paso) / paso * 1.0)), Math.sin(a) * r * (1 - 0.04 * k))); }
  const u = p[p.length - 1]; for (const [x, y, z] of [[u.x * 1.1 - 0.12, 0.2, u.z * 1.25], [u.x * 1.2 - 0.3, 0.06, u.z * 1.5], [u.x - 0.62, 0.04, u.z * 1.45], [u.x - 0.95, 0.04, u.z * 1.1]]) p.push(V(x, y, z));
  return S.movil([[tubo(p, 0.034, { lados: 7, trozos: 260 }), { tipo: 'tela', color: '#7a693c', rugosidad: 0.95 }], [new THREE.SphereGeometry(0.062, 12, 9).translate(p[p.length - 1].x, 0.055, p[p.length - 1].z), { tipo: 'tela', color: '#7a693c', rugosidad: 0.95 }]], null, { en, zona: 'silencios', id: 'cabo-recogido' });
}

/** Para medir cuánto suena sin tener que oírla: pruebas/marea-volumen.html. */
export const musica = { crearVoces, SEGUNDA, TERCERA, COMPAS, PULSO, hz };

export const capitulo = {
  id: 'marea', n: 3, titulo: 'La segunda parte', sonda: 'marea', recuerdo: 'marea',
  senal: { texto: 'No puedo hablar. Vamos por la segunda parte.', dial: 0.63 },
  mundo: { nombre: 'Thalassa', donde: 'Anfitrite · mar abierto', aspecto: { a: '#0f2d5c', b: '#2f7fa8', c: '#d9e6ea', bandas: 0.1, nubes: 0.55, mar: 0.96, hielo: 0.1, luces: 0.12, relieve: 0.25, aire: '#8ecbff' } },
  sitio: () => import('../../ciudades/coro.js'), luz: new URL('../../ciudades/coro.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Marea Lenta. Ciclo 203. Bajó a Thalassa a medir mareas, y el Coro le pidió silencio hasta el final de la pieza.', { gesto: 'saludo' }],
      ['tuerca', '¿Y eso cuándo fue?'],
      ['ada', 'En el 997.'],
      ['tuerca', 'Veintinueve ciclos. Y van por la segunda parte. Hmpf. Menudo estribillo.'],
      ['ada', 'Avisar por la radio no es hablar. Por escrito, vale. Vega, ¿de dónde sale la señal?'], 1.8,
      ['ada', '¿Vega?', { gesto: 'duda' }], 1.3,
      ['vega', 'Perdonad. La estaba escuchando. ¿Decíais algo?'],
      ['vega', 'Sale de una ciudad que flota. El rumbo está puesto. Desde hace un rato.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Thalassa. Noventa y seis por ciento de océano y tres islas. Dicen que eran cuatro.'],
    ['ada', 'El Coro no usa relojes. Cuenta en miradas: lo que aguantan todos viendo el cielo sin decir nada.'],
    ['pulcro', '¡Bip! ¡He puesto una bandeja en la entrada! ¡Para las botas mojadas!'],
    ['sputnik', 'Mrrau. «Noventa y seis por ciento de pecera. Por fin un mundo bien pensado.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos }) {
    const p = puntos.sonda, sonda = crearSonda(S, 'marea', { en: { x: p.x, y: p.y, z: p.z, ry: -2.2 }, zona: 'sala' }), gato = ponerGato(S, { en: { x: -0.8, y: 0.35, z: 2.2, ry: Math.PI } }), recuerdo = crearRecuerdo(S, 'marea', { en: { x: 9, y: 1, z: -66, e: 3 }, oculto: true, tam: 0.115, radio: 2.8, texto: 'Coger la caracola', textoLlevar: 'Llevártela a bordo', textoDejar: 'Dejarla ahí' });
    const cabo = adujar(S, { x: -26.15, y: 0, z: -4.35, ry: 0.5 }), focos = ['#3fedff', '#4f7dff', '#ff61e1'].map(color => S.luzViva({ color, fuerza: 0, alcance: 13 })), late = S.luzViva({ color: '#bff4ff', fuerza: 0, alcance: 9 }), agua = S.luzViva({ color: '#9fe8ff', fuerza: 0, alcance: 46 }), halos = S.destellos(10, '#8fe9ff', { zona: 'sala' }), motas = S.destellos(9, '#ffc9ee');
    return { sonda, gato, recuerdo, cabo, focos, late, agua, halos, motas };
  },

  // ——— en Primera Voz ———
  async jugar(C) {
    const { S, M, hud, sonda, gato, puntos, piezas, cosas } = C, { cabos, cantores, mar, organo, bola } = piezas, capi = C.capitan, son = M.sonido, est = C.estado, dichas = est.dichas ||= {}, ya = p => C.partida.hecho('marea', p), POZO = puntos.pozo, boyaP = sonda.raiz.position, usable = id => M.sitio.R.usables.find(u => u.id === id);
    /** De fondo. `suelta` lo dice una sola vez en toda la partida. */
    const radio = (l, siempre = false) => C.radio(l, { siempre }), suelta = (k, ...l) => { if (dichas[k]) return; dichas[k] = 1; C.guarda(); C.aparte(() => radio(l)); }, sinVoz = q => ({ ...quien(q, 'por la radio'), voz: null });
    const rPozo = () => Math.hypot(capi.pos.x - POZO.x, capi.pos.z - POZO.z), azimut = () => Math.atan2(capi.pos.z - POZO.z, capi.pos.x - POZO.x), sobre = (a, r, y = MAR) => V(POZO.x + Math.cos(a) * r, y, POZO.z + Math.sin(a) * r), enSala = () => rPozo() < 17.4, enGrada = () => String(M.capitan.asiento?.id || '').startsWith('coro-grada'), enSilencios = () => M.zona?.id === 'silencios', enPlaza = () => Math.hypot(capi.pos.x, capi.pos.z + 28) < 12.4, dSonda = () => Math.hypot(capi.pos.x - boyaP.x, capi.pos.z - boyaP.z);
    const visto = p => { const c = M.camara.position, a = V(p.x - c.x, p.y + 0.2 - c.y, p.z - c.z), d = a.length(); return d < 40 && a.normalize().dot(capi.mira) > 0.45; };
    let dadas = 0; const paso = (id, f, o) => C.paso(id, async c => { await f(c); dadas++; }, o);

    // ——— callar: la ciudad entera (`calla`), o todo lo que se oye (`nivel`) ———
    let callada = null, mudo = 0, tMudo = 0, bus = null; const calla = si => { if (si !== callada) piezas.calla((callada = si) ? 1 : 0); }, ponNivel = seg => { const g = son.master?.gain; if (g && !son.mudo) g.setTargetAtTime(son.volumen * (1 - mudo), son.ctx.currentTime, Math.max(0.01, seg / 3)); }, nivel = (k, seg = 1) => { mudo = k; tMudo = seg + 0.5; ponNivel(seg); };
    S.alAcabar(() => { if (mudo) nivel(0, 0.3); });
    const voces = crearVoces(son, en => { if (!en) return 0; const c = M.camara.position, x = en.x - c.x, z = en.z - c.z, y = M.capitan.yaw, d = Math.hypot(x, z) || 1; return lim((x * Math.cos(y) - z * Math.sin(y)) / d, -1, 1) * 0.75 * lim(d / 3); });

    // ——— Marea: una boya con hélice ———
    const boya = { meta: null, mira: null, sigue: false, v: 0, vel: 0.8, alza: null, sopla: 0, fiesta: 0 }, CORO = V(POZO.x - 4, 2, POZO.z), CASA = V(puntos.sonda.x, MAR, puntos.sonda.z), destello = new Float32Array(10); let mando = null;
    const brillo = (i, t) => mando ? mando(i, t) : Math.max(destello[i], 0.12 + 0.1 * Math.sin(t * 1.2 + i * 0.63) + boya.fiesta * (0.45 + 0.55 * Math.sin(t * 7 - i * TAU / 5))); sonda.luces(brillo);
    const flota = (dt, t) => {
      const p = boyaP; if (boya.sigue) boya.meta = sobre(lim(azimut(), -2.1, 2.1), enGrada() ? 6.1 : lim(9.9 - 1.15 * (rPozo() - 10.2), 5.5, 8.7)); let ry = null; /* cuanto más lejos del agua se está, o más bajo, más adentro: que el pretil no la tape */ const m = boya.meta;
      if (m && !boya.alza) { const dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz), v = d > 0.15 ? Math.min(boya.vel, d * 0.8) : 0; boya.v += (v - boya.v) * (1 - Math.exp(-dt * 1.5)); if (d > 1e-3) { const s = Math.min(d, boya.v * dt); p.x += dx / d * s; p.z += dz / d * s; } if (d > 1.3) ry = Math.atan2(dx, dz); } else boya.v *= Math.exp(-dt * 2);
      if (boya.alza) p.lerp(boya.alza(t), 1 - Math.exp(-dt * 6)); else p.y += (mar.altura(p.x, p.z, t) + 0.01 - p.y) * (1 - Math.exp(-dt * 5));
      if (ry === null) { const q = boya.mira || capi.pos; ry = Math.atan2(q.x - p.x, q.z - p.z); } sonda.raiz.rotation.y = giroA(sonda.raiz.rotation.y, ry, 1 - Math.exp(-dt * (boya.alza ? 1.8 : 1.2)));
      boya.sopla = Math.max(0, boya.sopla - dt); sonda.helice = 0.12 + boya.v * 1.9; sonda.burbujas = lim(boya.v * 0.7 + (boya.sopla > 0 ? 1 : 0)); const g = sonda.raiz.rotation.y; for (let i = 0; i < 10; i++) { destello[i] *= Math.exp(-dt * 0.8); const a = (i + 0.5) * TAU / 10 + g, k = brillo(i, t); cosas.halos.pon(i, { x: p.x + Math.sin(a) * 0.315, y: p.y + 0.16, z: p.z + Math.cos(a) * 0.315, tam: (0.07 + 0.09 * lim(k)) * (1 + oscura), k: (0.55 + 0.4 * oscura) * lim(k - 0.1) }); } boya.fiesta *= Math.exp(-dt * 0.55);
    };
    /** Lo que dice: burbujas, luces y un paréntesis. */
    const pompas = (n = 5) => { boya.sopla = 0.4 + n * 0.16; boya.fiesta = 1; for (let i = 0; i < n; i++) { const h = 340 + 62 * ((i * 5) % 7); S.sonido.tono({ hz: h, a: h * 1.9, dura: 0.14, fuerza: 0.055, retraso: i * 0.15 + 0.05 * ((i * 3) % 4), en: boyaP, eco: 1, alcance: 24 }); } }, dice = (o = {}, n = 5) => [() => { pompas(n); }, ['sonda', '(…)', o]]; cosas.dice = dice; cosas.boya = boya;

    // ——— las tres cúpulas: el torno hasta media agua, y lo último a mano y de oído ———
    const T = Object.fromEntries(Object.values(cabos).map(E => [E.id, { E, noray: E.nudo.clone(), fase: E.puesta ? 'puesta' : E.k >= 0.74 ? 'noray' : 'torno', calma: 0, bien: 0, t: 0, n: 0 }])), lista = Object.values(T), puestas = () => lista.filter(q => q.fase === 'puesta').length, ultima = q => lista.every(o => o === q || o.fase === 'puesta'), arg = V(), mano = V(), punto = new THREE.Object3D(); cosas.cupulas = T; let coge = null, par = null, onda = 0, late = 0;
    const coger = q => { coge = q; q.fase = 'mano'; q.t = q.bien = 0; q.n++; q.vuelve = null; q.E.ocupado = true; S.sonido.golpe({ tipo: 'tela', en: q.noray, fuerza: 0.6 }); par ||= voces.par(); }, vuelve = q => { q.vuelve = { de: q.E.nudo.clone(), k: 0 }; S.sonido.golpe({ tipo: 'tela', en: q.noray, fuerza: 0.7 }); }, soltar = escapa => { const q = coge; if (!q) return; coge = null; q.calma = 0; q.fase = ultima(q) && q.t > 2.5 ? 'sola' : 'noray'; vuelve(q); if (escapa) C.aviso('El cabo se te ha escapado. Ha vuelto solo a su noray.'); };
    for (const q of lista) { const u = usable('coro-torno-' + q.E.id); if (u) u.cuando = () => q.fase === 'torno' && !q.E.ocupado && !coge; C.usa({ id: 'cabo-' + q.E.id, en: V(q.noray.x, 0.5, q.noray.z), texto: 'Coger el cabo', radio: 2.3, tol: 0.55, atraves: true, cuando: () => C.enPaso === 'cupulas' && !coge && (q.fase === 'noray' || q.fase === 'sola'), hacer: () => coger(q) }); }
    C.usa({ id: 'soltar', en: punto, texto: 'Soltar el cabo', radio: 4, tol: 2, atraves: true, cuando: () => !!coge && coge.t > 0.6, hacer: () => soltar(false) });
    const gancho = q => arg.copy(GANCHO).applyQuaternion(q.E.grupo.quaternion).add(q.E.grupo.position), largo = (a, q) => Math.hypot(a.x - arg.x, a.z - arg.z) - Math.hypot(q.noray.x - arg.x, q.noray.z - arg.z);
    /** Dos notas que no son la misma laten: `mal` hercios de diferencia, `mal` temblores por segundo. El cabo tiembla igual, y la cúpula parpadea. */
    const tiembla = (q, dt, mal, v) => { const a = lim(Math.abs(mal) / 2.2); onda += dt * Math.min(8.5, Math.abs(mal)) * TAU; q.E.tenso = lim(0.72 + 0.28 * a * Math.sin(onda)); late = v * a * (0.5 + 0.5 * Math.cos(onda)); par?.pon(q.E.hz * 2, mal, v * 0.2, arg); return a; }, llega = q => { q.fase = 'viene'; q.v = 0; q.k0 = q.E.k; };
    const cuerdas = dt => {
      late *= Math.exp(-dt * 6); let suena = false;
      for (const q of lista) {
        const { E } = q; if (q.vuelve) { const u = q.vuelve; u.k = Math.min(1, u.k + dt / 0.7); E.nudo.lerpVectors(u.de, q.noray, suave(u.k)); E.nudo.y += Math.sin(Math.PI * u.k) * 0.25; if (u.k >= 1) { q.vuelve = null; E.nudo.copy(q.noray); S.sonido.golpe({ tipo: 'madera', en: q.noray, fuerza: 0.3 }); } }
        if (q.fase === 'torno' && E.k >= 0.74 && !E.ocupado) q.fase = 'noray';
        if (q === coge) {
          const c = M.camara; c.updateMatrixWorld(); q.t += dt; mano.set(0.27, -0.33, -0.62).applyMatrix4(c.matrixWorld); gancho(q); const d = largo(mano, q), x = q.x = d - TIRA[E.id], sola = ultima(q), mal = sola ? -(3 + 1.25 * Math.max(0, d)) : Math.abs(x) < 0.4 ? x * 0.9 : Math.sign(x) * (2.6 * Math.abs(x) + 0.9 * x * x), a = tiembla(q, dt, mal, lim(q.t / 0.8)); suena = true;
          /* el chicote queda fuera de cuadro: se ve entrar el cabo en la mano, no dónde se acaba */ mano.set(0.4, -0.5, -0.12).applyMatrix4(c.matrixWorld); mano.y += 0.03 * a * Math.sin(onda); mano.x += 0.014 * a * Math.sin(onda * 0.71); E.nudo.lerp(mano, 1 - Math.exp(-dt * 16)); if (d > 10.5) { soltar(true); continue; }
          if (!sola) { q.bien = Math.abs(x) < 0.5 && Math.hypot(capi.vel.x, capi.vel.z) < 0.6 ? q.bien + dt : Math.max(0, q.bien - dt * 2); if (q.bien > 1.6) { coge = null; llega(q); vuelve(q); suelta('afina', ['ada', 'Ahora. Ya no son dos notas.']); } }
        } else if (q.fase === 'sola') { gancho(q); suena = true; q.calma = Math.min(1, q.calma + dt / 7); tiembla(q, dt, -3 * (1 - q.calma) ** 1.6, 1 - 0.25 * q.calma); if (q.calma >= 1) { llega(q); q.solo = true; } }
        else if (q.fase === 'viene') { gancho(q); suena = true; q.v = Math.min(1, q.v + dt / 5.6); E.ocupado = true; E.k = Math.min(0.9999, q.k0 + (1 - q.k0) * suave(q.v)); E.tenso = 1 - 0.35 * q.v; par?.pon(E.hz * 2, 0, 0.24 * (1 - q.v * 0.5), arg); if (q.v >= 1) { E.pon(1); E.golpe = 1; E.ocupado = false; q.fase = 'puesta'; E.toca(); } }
      }
      if (!suena && par) { par.para(); par = null; } if (late > 0.01) { cosas.late.x = arg.x; cosas.late.y = 1.1; cosas.late.z = arg.z; } cosas.late.fuerza = late * 2.2; if (coge) { punto.position.set(0, 0, -1.1).applyMatrix4(M.camara.matrixWorld); punto.updateMatrixWorld(); }
    }; S.alAcabar(() => par?.para());

    // ——— el silencio sin estrenar ———
    const SIL = piezas.silencio, gs = SIL.grupo, e0 = gs.scale.x, casa = gs.position.clone(), LADO = 0.122, PRETIL = sobre(LADO, 10.28, 0.45), aparta = a => Math.abs(a - LADO) < 0.17 ? LADO + (a < LADO ? -0.17 : 0.17) : a, giro = new THREE.Quaternion(), ASE = { giro: new THREE.Euler(0.38, 0.38, -1.68, 'YXZ'), en: V(0.235, -0.195, -0.5), tam: 0.5 }, GIRO = new THREE.Quaternion(), pa = V(); cosas.ase = ASE; let lleva = 0, andado = 0, tMota = 0, libre = 2.2; const hueco = baja => { const c = M.camara.position, m = capi.mira, y = m.y - baja, l = Math.hypot(m.x, y, m.z); return M.sitio.choques.rayo(c.x, c.y, c.z, m.x / l, y / l, m.z / l, 2.2)?.d ?? 2.2; }; { const u = usable('coro-silencio-2'); if (u) u.cuando = () => lleva === 0 && !est.oido; }
    /** Deja la concha apoyada en un punto, tal como esté girada. */
    const caja = new THREE.Box3(), posa = p => { gs.position.set(0, 0, 0); gs.updateMatrixWorld(true); caja.setFromObject(gs, true); gs.position.set(p.x - (caja.min.x + caja.max.x) / 2, p.y - caja.min.y - 0.012, p.z - (caja.min.z + caja.max.z) / 2); };
    const enPretil = (k = 1) => { lleva = 2; gs.userData.zona = ''; gs.rotation.set(0.12, 1.15, -1.62, 'YXZ'); gs.scale.setScalar(e0 * 0.8); posa(PRETIL); gastado(k); }, gastado = k => { gs.brillo = 0.12 + 0.88 * k; Object.assign(SIL.luz, { x: PRETIL.x + 0.12, y: 1.25, z: PRETIL.z, fuerza: 0.72 * k, alcance: 6 }); };
    const conSilencio = dt => {
      if (lleva !== 1) { if (tMota) { tMota = 0; for (let i = 0; i < 9; i++) cosas.motas.pon(i, { k: 0 }); } return; } const c = M.camara, k = 1 - Math.exp(-dt * 14), an = lim((c.aspect - 0.62) / 0.6), hx = ASE.en.x - 0.27 * (1 - an), hy = ASE.en.y - 0.115 * (1 - an); /* en un móvil de pie, en medio, entre los dos pulgares */ c.updateMatrixWorld(); gs.position.lerp(pa.set(hx, hy, ASE.en.z).applyMatrix4(c.matrixWorld), k); gs.quaternion.slerp(giro.copy(c.quaternion).multiply(GIRO.setFromEuler(ASE.giro)), k); gs.scale.setScalar(gs.scale.x + (e0 * ASE.tam - gs.scale.x) * (1 - Math.exp(-dt * 5))); /* su luz va por delante, y se recoge al arrimarse a algo para no quemarlo */ libre += (Math.min(hueco(0), hueco(0.6)) - libre) * (1 - Math.exp(-dt * 9)); const zl = Math.min(0.9, libre * 0.45), fl = Math.max(0.06, lim((libre - zl) / 1.3) ** 2); pa.set(0, -0.1, -zl).applyMatrix4(c.matrixWorld); Object.assign(SIL.luz, { x: pa.x, y: pa.y, z: pa.z, fuerza: 1.5 * fl, alcance: 7.5 });
      // el ruido de alrededor se le va cayendo dentro
      for (let i = 0; i < 9; i++) { const u = (tMota + i / 9) % 1, a = i * 2.4 + u * 1.5, r = 0.15 * (1 - u) ** 1.4 + 0.012; pa.set(hx - 0.035 + Math.cos(a) * r, hy + 0.055 + 0.17 * (1 - u), ASE.en.z + 0.02 + Math.sin(a) * r).applyMatrix4(c.matrixWorld); cosas.motas.pon(i, { x: pa.x, y: pa.y, z: pa.z, tam: 0.006 + 0.006 * ((i * 5) % 3), k: 0.9 * Math.sin(Math.PI * u) ** 1.5 }); } tMota += dt * 0.16;
      // por donde pasa, el mar se enciende sin hacer ruido
      andado += Math.hypot(capi.vel.x, capi.vel.z) * dt; if (andado > 3.4) { andado = 0; const a = Math.random() * TAU, r = 5 + Math.random() * 7; mar.nota(capi.pos.x + Math.cos(a) * r, capi.pos.z + Math.sin(a) * r, ['cian', 'magenta', 'azul', 'cian'][Math.floor(Math.random() * 4)], 0.75); }
    };

    // ——— la sala a oscuras y la pieza ———
    const foco = [0, 0, 0], boca = new Float32Array(organo.length), alto = organo.map((_, i) => i).sort((a, b) => organo[b].hz - organo[a].hz), salaMar = mar.uniformes.uSalaC.value.clone(), CANTA = { p: 0, g: 1, r: 2 }, CUPULA = { e: ['este', 6, 1], w: ['oeste', -6, 1], n: ['norte', 0, -6] }, TINTE = { cian: [0.2, 1, 0.92], magenta: [1, 0.3, 0.86], azul: [0.36, 0.6, 1], ambar: [1, 0.74, 0.44] }, golpe = [0, 0, 0], agua = [0, 0, 0], ALTO = [1.7, 3.1, 1.9]; let oscura = 0, meta = 0, sigueNota = 0, pieza = null;
    /** 0: las lámparas como siempre · 1: solo el agua, las que cantan y las luces de Marea. */
    const penumbra = (k, seg = 6) => { meta = k; S.luces.poner('sala', 1 - 0.94 * k, seg); S.exposicion(0.7 - 0.24 * k, 1.7 - 0.8 * k); if (seg <= 0) oscura = k; };
    const luces = dt => {
      oscura += (meta - oscura) * (1 - Math.exp(-dt * 0.6)); mar.uniformes.uSalaC.value.copy(salaMar).multiplyScalar(1 - 0.88 * oscura);
      for (let i = 0; i < 3; i++) { foco[i] *= Math.exp(-dt * 0.42); const q = cantores[i].q, f = cosas.focos[i]; f.x = q.p.x + ALTO[i] + 0.9; f.y = 0.9; f.z = q.p.z + (i - 1) * 0.7; f.fuerza = foco[i] * oscura; q.c.uniformes.uVela.value = 0.22 + (0.9 + foco[i] * 0.12) * oscura; }
      if (oscura > 0.02) for (let i = 0; i < boca.length; i++) if (boca[i] > 0) { boca[i] = Math.max(0, boca[i] - dt * 0.33); organo[i].luz(1.7 * suave(Math.min(1, boca[i] * 1.2))); }
      // el agua alumbra la bóveda desde abajo, del color de lo que acaba de sonar: una luz muy honda, para que llegue igual a todas partes
      let m = 0.001; for (let j = 0; j < 3; j++) { golpe[j] *= Math.exp(-dt * 0.62); agua[j] += (golpe[j] - agua[j]) * (1 - Math.exp(-dt * 3)); m = Math.max(m, agua[j]); } const l = cosas.agua; l.x = POZO.x; l.y = -8; l.z = POZO.z; l.rgb = agua.map(v => v / m); l.fuerza = 78 * m / (1 + 0.16 * m) * oscura;
    };
    /** Toca una nota y la enseña: garganta y lomo si la canta alguien, la boca del tubo si es del órgano, un anillo en el agua y una luz de Marea, que va siguiendo la partitura. */
    const da = ([, v, m, pulsos, f], fuerza = 1) => {
      let en = CORO; if (v in CANTA) { const i = CANTA[v], c = cantores[i]; en = c.q.p; c.gesto(0.55 * f); foco[i] = Math.min(4.6, foco[i] + 3.4 * f); } else if (v === 'o') { const i = alto[(m * 5 + 3) % alto.length]; en = organo[i].en; boca[i] = Math.min(1, 0.5 + pulsos / 8); } else if (v in CUPULA) { const [id, x, z] = CUPULA[v]; en = cabos[id].grupo.position; mar.nota(POZO.x + x, POZO.z + z, COLOR[v], 0.5); } else { en = V(POZO.x + 2, 8, POZO.z - 3); mar.nota(boyaP.x, boyaP.z, 'cian', 0.42 * f); destello.fill(0.6); }
      destello[sigueNota++ % 10] = 1; { const t = TINTE[COLOR[v]], k = f * (v === 'o' ? 0.34 : v === 'c' ? 0.3 : 0.85); for (let j = 0; j < 3; j++) golpe[j] += t[j] * k; } voces[v](hz(m), pulsos * PULSO, f * fuerza, en);
    };
    /** Un compás: cada nota a su hora. `fuerza`: un número, o una función que lo da. */
    const compas = (notas, fuerza = 1) => { const l = [...notas].sort((a, b) => a[0] - b[0]); let t = 0, i = 0; return C.hasta(dt => { while (i < l.length && t >= l[i][0] * PULSO) { const f = typeof fuerza === 'function' ? fuerza() : fuerza; if (f > 0.02) da(l[i], f); i++; } t += dt; return t >= COMPAS; }); };
    /** Desde que se acaba la segunda, la sala ya no para. Fuera se oye un poco, hasta que se oye el mar. */
    const tercera = async () => { if (pieza === 'tercera') return; pieza = 'tercera'; bola.va(0.53); for (let i = 0; ; i = (i + 1) % TERCERA.length) await compas(TERCERA[i], () => lim(1 - (rPozo() - 15) / 11) * (hud.habla ? 0.5 : 0.85)); };

    // ——— lo que corre en cada fotograma ———
    C.vigila((dt, t = 0) => {
      flota(dt, t); cuerdas(dt); conSilencio(dt); luces(dt); calla(lleva === 1 || enSilencios() || !!par || !!pieza && rPozo() < 25 || C.enPaso === 'ensayo' && enSala());
      // si el sonido nace tarde, o alguien toca el volumen, el silencio sigue siendo silencio
      if (son.master !== bus) { bus = son.master; if (mudo) ponNivel(0); } if (mudo && (tMudo -= dt) < 0) { tMudo = 0.5; ponNivel(0.1); }
    });
    C.aparte(async () => { for (;;) { await C.evento('silencio'); await C.espera(6.2); if (callada) piezas.calla(1); } });
    gato.sigue(true); boya.mira = CORO; if (ya('callada')) piezas.noche(1, 0);

    // 1 · un saludo que se contesta callando
    await paso('saludo', async () => {
      C.rumbo('Cruza la pasarela hasta la plaza.'); C.pistas([[50, 'vega', 'La plaza está al frente. Toda la ciudad sale de ahí.']]); C.deCamino([{ tras: 4.8, di: [['ada', 'El aviso del muelle lo he traducido yo. Está todo, menos la música.']] }]);
      if (!S.estado.saludado) { await C.hasta(enPlaza); C.rumbo('Te saludan. Quédate un momento sin hacer nada.'); C.pistas([[16, 'ada', 'Se contesta callando. Basta con no andar un rato.'], [50, 'sputnik', 'Prrr. «Es lo más fácil del mundo. Mírame.»']]); await C.hasta(() => S.estado.saludado); C.rumbo(null); C.pistas(null); await C.espera(2.4); }
      C.aparte(() => radio([['ada', 'Te han dicho hola. Y has contestado sin abrir la boca.'], 2.6, ['vega', 'Cuarenta hercios. Lo he notado en la barriga.'], ['ada', 'Vega, no tienes barriga.'], ['vega', 'Lo sé. Por eso me ha llamado la atención.']], true));
    });

    // 2 · la sala de ensayo
    await paso('encuentro', async () => {
      C.rumbo('Sigue la música hasta la cúpula grande.'); C.pistas([[55, 'vega', 'Es la más alta, al otro lado de la plaza. Se oye desde aquí.']]); let bajito = null; C.deCamino([{ cerca: { x: 0, z: -49 }, radio: 15, cuando: () => !hud.habla, di: () => { bajito = C.radio([['ada', 'Están ensayando. De aquí en adelante, bajito.'], ['pulcro', '¡Bip! ¡Entendido!'], ['ada', 'Más.'], ['pulcro', '(¡bip!)']], { siempre: false }); } }]);
      await C.hasta(() => enSala() && dSonda() < 7.2); C.rumbo(null); C.pistas(null); C.deCamino(null); boya.mira = null; boya.sigue = true; await C.hasta(() => dSonda() < 5.4 || !enSala()); await C.loQueSea([bajito, C.espera(7)]); await C.espera(0.8);
      await C.charla([...dice({ gesto: 'saludo' }, 6), ['ada', 'Es ella. Marea Lenta. Eso no sé traducirlo: eran luces.']]);
      const r = est.hola = await C.elige('sonda', '(…)', ['Hola, Marea.', '¿No puedes hablar?', 'Callar también.']);
      await C.charla([...(r === 2 ? [1.6, () => { pompas(9); }, 1.6, ['ada', 'Se ha puesto contentísima. Por fin alguien le sigue la conversación.']] : [...dice({ gesto: r ? 'no' : 'saludo' }), ['ada', r ? 'Eso ha sido un no. Muy redondo.' : 'Eso ha sido un hola. Creo. Tenía forma de hola.']]), ['ada', 'Le pidieron silencio hasta el final de la pieza. Y ahí sigue, por educación.'], ['tuerca', '¿Y cuándo es el final?'], ['ada', 'Está en la pared, junto a la puerta por la que has entrado. Es ese cabo.']]);
      C.rumbo('Lee la partitura, junto a la puerta.'); C.pistas([[40, 'ada', 'Donde la bola rosa. Un nudo es una nota.']]); await C.evento('nota', d => d.id === 'coro-partitura'); C.rumbo(null); C.pistas(null); await C.hasta(() => !hud.abiertos.size); await C.espera(0.5);
      await C.charla([['tuerca', 'Ocho nudos en veintinueve ciclos. He visto óxido con más prisa.'], ['ada', 'No pasan de nudo hasta que la nota sale bien.']], { mira: false });
      C.rumbo('Mira el cabo, detrás de la bola rosa.'); C.pistas([[20, 'ada', 'Más arriba, en la pared. Va a la altura de la puerta.']]); await C.mirada(bola.punto(0.516), { ang: 0.2, seg: 0.9, atraves: true }); C.rumbo(null); C.pistas(null);
      await C.charla([['tuerca', 'Ahí se les ha caído alguno. Hay un hueco.'], ['ada', 'El final lo cantan las cúpulas. Y andan sueltas: esperan a que la marea las junte.'], ['tuerca', 'Si hay tornos. ¿Por qué no tiran del cabo?'], ['ada', 'No tienen manos.'], ['sputnik', 'Mau. «Yo tengo cuatro. No cuentes conmigo.»']], { mira: false });
    }, { en: { x: 0, y: 0, z: -39.5, yaw: 0 } });

    // 3 · tres cúpulas, tres notas
    const CASAS = { este: 'la de la derecha', oeste: 'la de la izquierda', norte: 'la de detrás de la sala' }; let clave = null;
    const guia = () => {
      const q = coge, de = f => lista.find(o => o.fase === f), s = de('sola'), v = de('viene'), n = de('noray'), k = q ? 'mano' + q.E.id + (ultima(q) ? 'u' : '') + q.n : s ? 'sola' : v ? 'viene' + v.E.id : (n ? 'noray' + n.E.id : 'torno') + puestas(); if (k === clave) return; clave = k;
      if (q && ultima(q)) { C.rumbo('Afina el cabo.'); return C.pistas([[9, 'tuerca', 'Cuanto más tiras, más tiembla. Me suena de algo. Hmpf.'], [24, 'sputnik', 'Mau. «Suéltalo. Es lo que hago siempre.»'], [55, 'ada', 'Primero se escucha. Suéltalo y escucha.']]); }
      if (q) { C.rumbo('Aléjate o acércate hasta que no tiemble.'); suelta('casi', ['ada', 'El cabo y la cúpula suenan casi igual. Lo que tiembla es el casi.']); const h = () => { if (coge === q) radio([['vega', q.x < 0 ? 'El cabo suena por debajo de la cúpula. Aléjate un poco.' : 'Ahora suena por encima. Acércate un poco.']]); }; return C.pistas([[15, h], [32, h], [52, h], [80, h]]); }
      if (s) { C.rumbo('Déjalo estar.'); return C.pistas(null); } if (v) { C.rumbo(null); return C.pistas(null); } if (n) { C.rumbo('Coge el cabo del noray.'); suelta('mano', ['tuerca', 'Lo último, a mano. Un torno no tiene oído.']); return C.pistas([[30, 'tuerca', 'El noray está junto al torno. Es la seta donde se ata el cabo.']]); }
      C.rumbo(`Trae las cúpulas con los tornos. Van ${puestas()} de 3.`); C.pistas([[45, () => { const o = lista.filter(x => x.fase === 'torno').sort((a, b) => a.noray.distanceTo(capi.pos) - b.noray.distanceTo(capi.pos))[0]; if (o) radio([['tuerca', `Te queda ${CASAS[o.E.id]}. Tres vueltas de torno y casi está.`]]); }], [110, 'vega', 'Hay dos tornos en la plaza, a los lados, y otro en la terraza de detrás de la sala.']]);
    }, amarra = q => { if (!q.E.puesta) q.E.pon(1); q.fase = 'puesta'; };
    await paso('cupulas', async () => {
      clave = null; boya.sigue = true; C.aparte(async () => { await C.espera(0.5); suelta('tornos', ['tuerca', 'Manos llevamos. Hay un torno a cada lado de la plaza y otro en la terraza de detrás.']); }); const fin = C.vigila(guia), junto = id => ({ x: cabos[id].torno.x, z: cabos[id].torno.z });
      C.deCamino([
        { cerca: junto('este'), radio: 4, cuando: () => T.este.fase === 'torno', di: () => suelta('este', ['ada', 'La guardería. Lo primero que se aprende ahí es a callar.']) },
        { cerca: junto('oeste'), radio: 4, cuando: () => T.oeste.fase === 'torno', di: () => suelta('oeste', ['pulcro', '¡Bip! ¡Un huerto flotante! ¡Tierra! ¡En el mar!'], ['tuerca', 'Déjale. Se le pasa.']) },
        { cerca: junto('norte'), radio: 5, cuando: () => T.norte.fase === 'torno', di: () => suelta('norte', ['vega', 'La vigía. Esperan ahí a la cuarta isla, por si vuelve.'], ['ada', 'Aquí, lo que hace cuatro tiende a irse.']) },
        { cerca: { x: 0, z: -28 }, radio: 8.2, tras: 3, cuando: () => !hud.habla && !coge, di: () => suelta('cria', ['sputnik', 'Mrrau. «Ahí dentro hay un pez de siete metros. Lo estoy pensando.»']) },
      ]);
      await C.todo(lista.map(q => C.parte(q.E.id, async () => { await C.hasta(() => q.fase === 'puesta'); if (q.solo) suelta('solo', ['sputnik', 'Prrr. «No hacer nada. Por fin una tarea a mi altura.»']); }, { hecho: () => amarra(q) })));
      fin(); C.rumbo(null); C.pistas(null); await C.espera(3.2);
    }, { en: { x: 0, y: 0, z: -20.6, yaw: 0 }, hecho: () => lista.forEach(amarra) });

    // 4 · al final le falta algo
    const CESTA = { x: -26.15, y: 0.05, z: -4.35 }, enCesta = () => { gato.sigue(false); gato.en({ ...CESTA, ry: 2.4 }); gato.tumba(); }, escaquea = async () => { await C.hasta(() => gato.modo !== 'sigue' || !visto(gato.pos)); if (gato.modo === 'sigue') enCesta(); }; let finales = 0;
    /** El final de la segunda, tal como lo tienen: tres cúpulas, una espera larga y otra vez. */
    const alFinal = async () => { const va = () => C.enPaso === 'ensayo'; while (va()) { if (!enSala()) { await C.hasta(() => !va() || enSala()); await C.espera(1); continue; } for (const [v, m, ...con] of [['e', 43, ['g', 43, 0.5]], ['w', 38], ['n', 47, ['p', 50, 0.6], ['r', 59, 0.5]]]) { if (!va()) return; da([0, v, m, 3.8, 1]); for (const [w, n, f] of con) da([0, w, n, 3.4, f]); await C.espera(1.9); } finales++; await C.espera(COMPAS); } };
    await paso('ensayo', async () => {
      C.rumbo('Vuelve a la sala de ensayo.'); C.pistas([[50, 'vega', 'Están las tres. Ahora pueden cantar el final. Ve, que empiezan.']]); C.aparte(escaquea); C.aparte(alFinal); boya.mira = CORO; boya.sigue = false; boya.meta = CASA;
      await C.hasta(() => enSala() && rPozo() < 14.5); C.rumbo(null); C.pistas(null); const n = finales; await C.hasta(() => finales > n); await C.espera(4.4);
      await C.charla([['tuerca', '¿Ya está? Se han parado.'], ['ada', 'Falta la última nota. Era de la cuarta cúpula. Una noche dejaron de oírla, y dicen que se la llevó la marea.'], ['ada', 'Desde entonces llegan aquí, esperan un poco y vuelven a empezar.'], 1.6, ['vega', 'Esperan siete segundos y tres décimas. Siempre los mismos. Con mucha educación.']], { mira: false });
      const r = await C.elige('ada', '¿Tú dónde buscarías una cúpula que no suena?', ['Mar adentro.', 'Donde no se oiga nada.', 'Donde esté el gato.'], { mira: false });
      await C.charla([[['vega', 'Mar adentro ya he escuchado. Ahí suena todo, hasta el fondo.'], ['ada', 'Buscar de oído donde no se oye. Eso es muy del Coro.'], ['tuerca', 'Pues búscalo tú, que yo no lo veo.']][r], r === 2 ? ['ada', '¿No venía contigo?'] : ['tuerca', 'Por cierto. ¿Y el gato?']], { mira: false });
    }, { en: { x: 0, y: 0, z: -45.5, yaw: 0 }, hecho: enCesta });

    // 5 · donde se guarda lo que no suena
    await paso('callada', async () => {
      C.aparte(escaquea); boya.mira = CORO; boya.sigue = false; boya.meta = CASA; C.rumbo('Busca la cúpula que falta.');
      const enConchas = () => Math.hypot(capi.pos.x + 19.1, capi.pos.z + 12.5) < 10; C.pistas([[24, () => { if (!enConchas()) radio([['tuerca', 'Hace rato que no oigo al gato. Y eso que al gato no se le oye.']]); }], [52, 'pulcro', '¡Bip! ¡Hay pelos en la casa de las conchas! ¡Once! ¡Y van hacia dentro!'], [90, 'ada', 'La casa de las conchas es la primera, a la izquierda del muelle. Al fondo tiene otra cortina.']]);
      C.deCamino([{ cerca: { x: -19.1, z: -12.5 }, radio: 6.4, tras: 0.6, cuando: () => !hud.habla, di: [['ada', 'Aquí guardan todo lo que ha sonado alguna vez.'], 0.6, ['vega', '¿Y lo que no?']] }]);
      await C.hasta(enSilencios); C.rumbo(null); C.pistas(null); C.deCamino(null); await C.espera(1.4); const callan = C.radio([[sinVoz('tuerca'), '(…)'], [sinVoz('pulcro'), '¡(…)!']]);
      await C.hasta(() => enSilencios() && Math.hypot(capi.pos.x - CESTA.x, capi.pos.z - CESTA.z) < 2.6); await C.loQueSea([callan, C.espera(9)]); await C.espera(1.2); await C.hasta(() => !hud.habla); if (gato.modo === 'sigue') enCesta(); gato.enPie(); gato.mira(M.camara);
      await C.charla([['sputnik', 'Mrrp. «La cuarta cúpula es esta.»'], ['sputnik', 'Mrrau. «No se la llevó la marea. Es que no hace ruido.»']], { mira: false }); C.aparte(async () => { await C.vivo(gato.salta({ x: CESTA.x + 0.55, y: 0.02, z: CESTA.z - 0.75 }, { alto: 0.25 })); gato.sienta(); }); await C.espera(1.4); C.aviso('El gato dormía en un cabo de amarre. Lleva recogido muchísimo tiempo.');
      C.rumbo('Escucha los silencios de la balda.'); C.pistas([[22, 'sputnik', 'Mau. «El rosa del fondo está nuevo. No lo ha usado nadie.»']]); if (!est.oido) { await C.evento('silencio', d => d.i === 2); C.rumbo(null); C.pistas(null); await C.espera(3.4); est.oido = 1; C.guarda(); }
      await C.charla([['sputnik', 'Mrrau. «Un silencio al final. Lo sabe cualquiera que duerma.»']], { mira: false }); C.rumbo('Llévate el silencio sin estrenar.');
      await C.toque({ id: 'llevar-silencio', en: V(casa.x, casa.y + 0.18, casa.z), texto: 'Llevarse el silencio', radio: 2.1, tol: 0.5, atraves: true }); C.rumbo(null);
    }, { en: { x: 0, y: 0, z: -40, yaw: 2.7 }, hecho: () => gato.sigue(true) });

    // 6 · se lleva en la mano, y no pesa
    const ESPERA = sobre(0.42, 5.2), aOscuras = () => { penumbra(1, 0); boya.mira = CORO; boya.sigue = false; boya.meta = ESPERA; if (!dadas) boyaP.copy(ESPERA); };
    await paso('llevar', async () => {
      lleva = 1; gs.userData.zona = ''; nivel(1, 2.2); piezas.noche(1, 26); penumbra(1, 20); gato.sigue(true); boya.mira = CORO; boya.sigue = false; boya.meta = ESPERA; await C.espera(0.9); C.aviso('Llevas un silencio sin estrenar. No pesa nada.'); C.rumbo('Lleva el silencio a la sala de ensayo.');
      C.pistas([[60, () => C.aviso('La sala de ensayo es la cúpula grande, al otro lado de la plaza.')], [130, () => C.aviso('Hay sitio en el pretil, delante de las gradas.')]]); const calladito = q => () => C.radio([[sinVoz(q), '(…)']]); C.deCamino([{ cerca: { x: -14, z: -17 }, radio: 6, di: calladito('ada') }, { cerca: { x: 0, z: -43 }, radio: 6, di: calladito('vega') }, { cerca: { x: 0, z: -52 }, radio: 5, di: () => C.rumbo('Deja el silencio en el pretil, delante de las gradas.') }]);
      await C.toque({ id: 'dejar-silencio', en: V(PRETIL.x, PRETIL.y + 0.15, PRETIL.z), texto: 'Dejar aquí el silencio', radio: 2.6, tol: 0.6, atraves: true }); C.rumbo(null); C.pistas(null); C.deCamino(null); lleva = 2; pieza = 'segunda'; const a = gs.position.clone(), q0 = gs.quaternion.clone(), s0 = gs.scale.x; enPretil(); const q1 = gs.quaternion.clone(), s1 = gs.scale.x, z = gs.position.clone(); gs.position.copy(a);
      await C.anima(1.1, k => { gs.position.lerpVectors(a, z, k); gs.position.y += Math.sin(Math.PI * k) * 0.12; gs.quaternion.slerpQuaternions(q0, q1, k); gs.scale.setScalar(s0 + (s1 - s0) * k); }); mar.nota(PRETIL.x - 3.2, PRETIL.z, 'magenta', 0.6); await C.espera(1.2); nivel(0, 4);
    }, { en: { x: -26.9, y: 0, z: -6.3, yaw: 1.4 }, hecho: () => { enPretil(); aOscuras(); } });

    // 7 · no hacer nada
    const alLado = async () => { const a = azimut(), l = a > 0.1 ? -1 : 1, b = a + l * 0.075; await C.vivo(gato.ve(sobre(b, 11.75, 0), { v: 1.6 })); await C.vivo(gato.salta(sobre(b, 12.75, 0.43), { alto: 0.3 })); gato.sienta(); gato.mira(CORO); await C.espera(7); gato.tumba(); };
    await paso('escuchar', async () => {
      pieza = 'segunda'; aOscuras(); C.rumbo('Siéntate entre el público.'); C.aparte(() => radio([['tuerca', 'Han bajado las luces. ¿Y ahora qué hay que hacer?'], ['ada', 'Nada.'], ['tuerca', '¿Nada?'], ['ada', 'Es lo más difícil. Siéntate donde quieras.']])); C.pistas([[40, 'ada', 'Las gradas están delante del pretil. Hay cojines de sobra.']]);
      let i = 0, solo = 0, visto1 = false; const butaca = async () => { if (enGrada()) return; solo = 0; if (visto1) C.rumbo('Siéntate entre el público.'); await C.hasta(dt => { solo += dt; return enGrada(); }); if (solo > 25) i = 0; C.rumbo('No hagas nada.'); C.pistas(null); C.aparte(async () => { await C.espera(6); if (enGrada()) C.rumbo(null); }); C.aparte(alLado); await C.espera(visto1 ? 1.2 : 3); visto1 = true; };
      for (; i < SEGUNDA.length - 1; i++) { await butaca(); await compas(SEGUNDA[i]); } await butaca();
      // y la última nota, que es de quien se calla
      boya.mira = null; boya.vel = 0.4; S.luces.poner('sala', 0.015, 4); da(SEGUNDA[9][0]); await C.espera(1.4 * PULSO); da(SEGUNDA[9][1]); await C.espera(2.2); nivel(1, 2.4);
      const ORDEN = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5], sitioDe = ORDEN.map((_, j) => ORDEN.indexOf(j)); let k = 0, y = M.capitan.yaw, p = M.capitan.pitch, mueve = 0, van = 0, inquieto = 0; mando = j => suave(lim(k * 10.5 - sitioDe[j])) * 1.1;
      await C.hasta(dt => {
        const c = M.capitan, v = Math.hypot(c.yaw - y, c.pitch - p) / Math.max(dt, 1e-3); y = c.yaw; p = c.pitch; mueve += (v - mueve) * (1 - Math.exp(-dt * 4)); const bien = enGrada() && mueve < 0.4; k = lim(k + (bien ? dt / 9 : -dt / 2.2)); inquieto = bien ? Math.max(0, inquieto - dt) : inquieto + dt;
        if (enGrada()) boya.meta = sobre(azimut(), 4.8 + 1.9 * k); const n = Math.floor(k * 10.5); if (n > van) mar.nota(boyaP.x, boyaP.z, 'cian', 0.34); van = n; gs.brillo = 1 + 0.5 * k; if (inquieto > 1.2) { inquieto = 0; C.rumbo(enGrada() ? 'No hagas nada.' : 'Siéntate. Falta el final.'); } else if (bien && k > 0.35) C.rumbo(null); return k >= 1;
      });
      C.rumbo(null); est.dicha = 1; await C.vivo(C.mira(() => ({ x: boyaP.x, y: boyaP.y + 0.55, z: boyaP.z }), 1.4)); await C.espera(0.5);
      // su primera palabra en veintinueve ciclos cae en la nota que faltaba
      nivel(0, 0.02); mando = () => 1.25; for (const [v, m, f] of [['c', 81, 1.2], ['r', 69, 0.7], ['p', 57, 0.6], ['g', 33, 0.7]]) voces[v](hz(m), 4.2, f, v === 'c' ? boyaP : CORO); C.aparte(() => C.anima(5, q => gastado(1 - q))); mar.nota(boyaP.x, boyaP.z, 'magenta', 0.8); sonda.gesto('salto');
      await C.charla([[{ ...sonda.quien, voz: { hz: 440, baile: 0, forma: 'sine', dura: 0.55, cada: 4, fuerza: 1.5, eco: 1 } }, 'Precioso.', { pausa: 0.5 }], async () => { for (const [n, w] of [[2, 0], [0, 0.5], [1, 0.35]]) { await C.espera(w); const q = cantores[n]; q.gesto(1); foco[n] = 4; S.sonido.golpe({ tipo: 'agua', en: q.q.p, fuerza: 1.6 }); S.sonido.ruido({ hz: 500, a: 160, q: 0.5, dura: 0.9, fuerza: 0.16, en: q.q.p, alcance: 40 }); } mando = null; boya.fiesta = 1; await C.espera(1.2); C.aparte(tercera); penumbra(0.45, 8); await C.espera(4.5); }], { mira: false });
      await C.charla([['ada', 'Veintinueve ciclos para elegir una palabra.'], ['tuerca', 'Y es la buena.'], 1.4, ['vega', '¿Ha dicho algo? Estaba escuchando.']], { mira: false });
      const r = await C.elige('ada', '¿Le preguntamos algo, ahora que puede?', ['¿Cuánto dura la tercera?', '¿Qué tal las mareas?', 'Nada. Callar.'], { mira: false });
      await C.charla([...(r === 2 ? [1.2, ['tuerca', 'Pues pregunto yo. ¿Cuánto dura la ter…?']] : [0.8]), () => { pompas(3); sonda.gesto('no'); }, 0.5, ['sonda', 'Chitón.'], 0.8, ['tuerca', 'Dos palabras en veintinueve ciclos. Y una es para mandar callar.'], ['tuerca', 'Me cae bien.']], { mira: false });
    }, { en: { x: 11.5, y: 0, z: -66, yaw: Math.PI / 2 }, hecho: () => { gastado(0); aOscuras(); penumbra(0.45, 0); C.aparte(tercera); } });
    boya.vel = 0.8; boya.mira = null; boya.sigue = true; gato.sigue(true);

    // 8 · lo que lleva dentro, y quién la sube
    const q = cantores[2].q, nido = { x: q.p.x, z: q.p.z, saca: q.saca }, HONDO = -2.7, morro = V(), sube = async (a, saca, r = 8.25) => { const s = q.saca; S.sonido.ruido({ hz: 420, a: 130, q: 0.5, dura: 1.6, fuerza: 0.16, en: q.p, alcance: 40 }); await C.anima(2, k => { q.saca = s + (HONDO - s) * k; }); const p = sobre(a, r); q.p.x = p.x; q.p.z = p.z; mar.nota(p.x, p.z, 'magenta', 0.6); await C.anima(2.8, k => { q.saca = HONDO + (saca - HONDO) * k; }); }, baja = async () => { const s = q.saca; await C.anima(2, k => { q.saca = s + (HONDO - s) * k; }); boya.alza = null; }, aCasa = async () => { await baja(); q.p.x = nido.x; q.p.z = nido.z; await C.anima(3, k => { q.saca = HONDO + (nido.saca - HONDO) * k; }); };
    const aLaPar = () => { const e = q.c.eje[0]; return morro.set(e.x, Math.max(e.y + 0.3, MAR), e.z); }, delante = { x: 11.5, y: 0, z: -66, yaw: Math.PI / 2 };
    await paso('tapa', async () => {
      C.rumbo('Acércate al pretil.'); C.pistas([[25, 'ada', 'Marea quiere enseñarte algo. Está en el agua, pegada al pretil.']]); await C.hasta(() => !M.capitan.sentado && rPozo() < 11.9 && dSonda() < 4.3); C.rumbo(null); C.pistas(null); const a = aparta(lim(azimut(), -1.9, 1.9)), aqui = () => q.p.x !== nido.x || q.p.z !== nido.z; boya.sigue = false; boya.meta = sobre(a, 9.05); C.aparte(() => C.vivo(sube(a, 1.6)));
      await C.hasta(() => aqui() && q.saca > 0.2); boya.alza = aLaPar; S.sonido.golpe({ tipo: 'agua', en: boyaP, fuerza: 0.8 }); await C.hasta(() => q.saca > 1.55); C.aparte(() => radio([['pulcro', '(¡bip! ¡un ascensor!)']])); await C.espera(1.2); boya.mira = V(2 * boyaP.x - capi.pos.x, 0, 2 * boyaP.z - capi.pos.z); await C.espera(1.8); C.rumbo('Abre la tapa de Marea.');
      const ancla = new THREE.Object3D(); ancla.position.set(0, 0.38, -0.1); sonda.raiz.add(ancla); await C.toque({ id: 'tapa', en: ancla, texto: 'Abrir la tapa', radio: 3.2, tol: 0.6, atraves: true }); C.rumbo(null); S.sonido.golpe({ tipo: 'metal', en: boyaP, fuerza: 0.3, hz: 1.7 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); boya.mira = null; C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['ada', 'A la cabecera de qué, no lo pone.'], ['sputnik', 'Mrrau. «A la cabecera me siento yo.»'], ['ada', 'Y en la tapa, que avise si se mueve un faro. Avisó por escrito. Escribir no es hablar.'], ...dice({ gesto: 'si' })]);
    }, { en: delante });

    // 9 · un hola para llevar
    await paso('caracola', async () => {
      boya.sigue = false; const g = cosas.recuerdo.grupo, a = aparta(lim(azimut(), -1.9, 1.9)); if (boya.alza) await C.vivo(baja()); boya.meta = sobre(a + (a > 0 ? -0.3 : 0.3), 8.1); let trae = true; C.vigila(() => { if (!trae) return; const e = q.c.eje[0]; g.position.set(e.x, e.y - 0.125, e.z); g.rotation.set(0.12, Math.atan2(capi.pos.x - e.x, capi.pos.z - e.z), 0, 'YXZ'); }); g.visible = false; C.aparte(async () => { await C.hasta(() => q.saca > -2 && q.p.x !== nido.x); g.visible = true; }); await C.vivo(sube(a, 1.75, 8.45));
      C.rumbo('Coge la caracola.'); C.pistas([[20, 'sputnik', 'Mrrp. «Te ha traído algo del fondo. A mí nunca me traen nada del fondo.»']]); await C.coge(cosas.recuerdo); trae = false; C.recuerdo(); C.rumbo(null); C.pistas(null); for (const [m, f] of [[1, 0.42], [2, 0.16], [3, 0.07]]) S.sonido.tono({ hz: 40 * m, dura: 5, forma: m === 1 ? 'triangle' : 'sine', fuerza: f, ataque: 0.8 });
      await C.charla([['ada', 'Es el saludo. Cuarenta hercios. Para decir hola sin abrir la boca.'], ...dice({ gesto: 'saludo' }, 6)]); C.aparte(() => C.vivo(aCasa()));
    }, { en: delante });
    boya.sigue = true; C.rumbo('Vuelve a la Libélula. O quédate un rato a escuchar.');
    if (!dichas.adios) C.deCamino([{ cerca: { x: 0, z: 0 }, radio: 7, di: () => suelta('adios', ['vega', 'Ha sido precioso.'], ['tuerca', 'Eso ya lo han dicho.'], ['vega', 'Lo sé. Allí, dos veces quiere decir que se repita.']) }]);
    // quien se sienta apaga las lámparas; quien se levanta las enciende
    let sentado = null; C.vigila(() => { const n = enGrada(); if (n !== sentado) { sentado = n; penumbra(n ? 1 : 0.45, 5); if (n) C.aparte(alLado); else gato.sigue(true); } });
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const D = [['ada', 'Eso ha sido un hola. Este ya me lo sé.'], ['tuerca', 'Van por la mitad de un nudo. Baja la voz.'], ['sputnik', 'Prrr. «Nos entendemos.»'], ['vega', 'Perdonad. ¿Ha saludado alguien?']];
    C.usa({ id: 'marea', en: C.sonda, texto: 'Saludar a Marea', radio: 4.6, tol: 0.6, atraves: true, hacer: (_, n) => C.charla([...C.cosas.dice({ gesto: n % 2 ? 'si' : 'saludo' }), D[n % D.length]]) });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      1.6,
      ['pulcro', '¡Bip! ¡He estado callado once segundos! ¡Seguidos!'],
      ['tuerca', 'Ocho.'],
      ['ada', 'Lo he puesto en el archivo. Marea Lenta, ciclo 1026: dos palabras. No hace falta resumirlo.'],
      ['vega', 'He dejado la señal puesta, muy bajito. Acaban de empezar la tercera.'],
      ['sputnik', 'Prrr. «El cabo era cómodo. Que conste.»'],
    ]);
  },
};

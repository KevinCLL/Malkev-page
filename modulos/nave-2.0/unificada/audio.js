// Audio compartido de La Malkevnia unificada.
//
// Un solo interruptor de sonido (el botón «Sonido» de la nave) manda sobre TODO lo que suena:
// - audio-nave (ambiente de cada sala) lo gestiona la propia nave;
// - el universo, el vuelo libre y el cine traen su propio sintetizador: aquí se registra cada
//   AudioContext que se cree en la página y se suspende o reanuda según ese interruptor;
// - en los modos a pantalla completa se cambia el ambiente (superficies con su propio clima sonoro,
//   el universo con su música de viaje) y al volver a la nave suena otra vez la sala en la que estabas.
// Los módulos nuevos no deben crear contexto propio: M.audio.context() y M.audio.bus(capa).

const Nativo = window.AudioContext || window.webkitAudioContext;
const SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)\//.test(navigator.userAgent);   // y todo lo del iPhone
const contextos = new Set();
let principal = null;              // el contexto de audio-nave
let sonidoOn = false;              // lo que dice el botón «Sonido» de la nave
let dormida = false;               // con la nave dormida (siesta.js) o en otra pestaña no suena nada
const callados = new Set();        // los que sonaban al dormirse: al despertar recuperan la voz
let salidaExterna = null;          // por aquí pasan todos los M.audio.bus(): es lo que calla «Sonido: no»
const oyentes = new Set();

/**
 * Safari (y todo lo del iPhone) cierra la página él solo si limpia de la memoria un parámetro de sonido (la frecuencia de un tono, un
 * volumen) justo después de soltar lo que lo hacía temblar: su hilo del sonido aún lo tiene apuntado. Aquí, un parámetro al que se conecta
 * algo ya no se suelta: se guardan los últimos 4096, unos cinco megas como mucho, y una partida entera usa menos de mil. Antes se guardaban
 * veinte segundos, y no siempre bastaba, porque Safari limpia cuando puede. Lo que se oye no cambia. Va antes del primer sonido y vale para
 * todos los módulos. La historia trae lo mismo en motor/sonido.js; con la marca `cuida`, la segunda en llegar no hace nada.
 * Lo prueba pruebas/temblor.mjs, en un Mac.
 */
function cuidarParametros() {
  const P = window.AudioNode?.prototype, guardados = [];
  if (!SAFARI || !P || P.connect.cuida || !window.AudioParam) return;
  const conecta = P.connect; let n = 0;
  P.connect = function (a, ...r) { if (a instanceof AudioParam) guardados[n++ % 4096] = a; return conecta.call(this, a, ...r); };
  P.connect.cuida = true;
}

/**
 * Con la página escondida (otra pestaña, la pantalla bloqueada) no suena nada: ni un viaje que no lo mire, como el vuelo libre, ni la campanita de un
 * logro, que despertaba el sonido de toda la nave. Y al volver, un iPhone deja a veces el sonido «interrupted», o en marcha pero sin avanzar, y la nave
 * se quedaba muda: al verse otra vez la página, o con el primer toque, se pide de nuevo; si ni así, se para antes. Lo que se calló a propósito está
 * «suspended», y eso no se toca.
 */
let mira = 0;
function alVolver(e) {
  if (e.type === 'visibilitychange') silenciar(document.hidden, true);
  if (document.hidden || (e.type !== 'visibilitychange' && ![...contextos].some(c => c.state === 'interrupted'))) return;
  const antes = [...contextos].map(c => [c, c.currentTime]); for (const c of contextos) if (c.state === 'interrupted') c.resume();
  clearTimeout(mira); mira = setTimeout(() => {
    if (!document.hidden) for (const [c, t] of antes) if (c.state === 'interrupted' || (SAFARI && c.state === 'running' && c.currentTime <= t)) c.suspend()?.then(() => c.resume()).catch(() => {});
  }, 900);
}

export function instalarRegistro() {
  cuidarParametros();
  for (const q of ['visibilitychange', 'pointerup']) document.addEventListener(q, alVolver, true);
  if (!Nativo || Nativo.__malkevnia) return;
  class AudioContextMalkevnia extends Nativo {
    constructor(...args) {
      super(...args);
      contextos.add(this);
      try { this.addEventListener('statechange', () => { if (this.state === 'closed') contextos.delete(this); else if (dormida && this.state === 'running') callar(this); }); } catch { /* Safari antiguo */ }
      // si el capitán tiene el sonido quitado, lo nuevo nace callado (salvo audio-nave, que lo lleva la nave)
      queueMicrotask(() => { if (!sonidoOn && !esPrincipal(this) && this.state !== 'closed') this.suspend().catch(() => {}); });
    }
  }
  // al salir de un viaje su contexto se cierra con órdenes a medias, y Firefox y Safari las rechazan. Si el módulo no mira la promesa, quedaba un error en la consola
  for (const k of ['resume', 'suspend', 'close']) AudioContextMalkevnia.prototype[k] = function () { const p = Nativo.prototype[k].call(this); p?.catch(() => {}); return p; };
  AudioContextMalkevnia.__malkevnia = true;
  window.AudioContext = AudioContextMalkevnia;
  if (window.webkitAudioContext) window.webkitAudioContext = AudioContextMalkevnia;
}

const esPrincipal = ctx => {
  if (!principal) { try { principal = window.AudioNave?.getAnalyser?.()?.context || null; } catch { principal = null; } }
  return ctx === principal;
};

function aplicar() {
  for (const ctx of contextos) {
    if (esPrincipal(ctx) || ctx.state === 'closed') continue;
    (sonidoOn ? ctx.resume() : ctx.suspend()).catch(() => {});
  }
  if (salidaExterna) salidaExterna.gain.setTargetAtTime(sonidoOn ? 1 : 0, salidaExterna.context.currentTime, .03);
  for (const f of oyentes) try { f(sonidoOn); } catch (e) { console.warn(e); }
  dispatchEvent(new CustomEvent('malkevnia:audio', { detail: { muted: !sonidoOn } }));
}

const callar = ctx => { callados.add(ctx); ctx.suspend().catch(() => {}); };
/** Calla todo mientras la nave duerme, también lo que empiece a sonar entonces. Al cambiar de pestaña, audio-nave se calla y vuelve por su cuenta: `menosLaNave`. */
export function silenciar(si, menosLaNave = false) {
  dormida = si;
  if (si) { for (const ctx of contextos) if (ctx.state === 'running' && !(menosLaNave && esPrincipal(ctx))) callar(ctx); return; }
  for (const ctx of callados) if (ctx.state !== 'closed' && (sonidoOn || esPrincipal(ctx))) ctx.resume().catch(() => {});
  callados.clear();
}

/** Sigue el botón «Sonido: sí/no» de la nave (lo único que el capitán toca). */
export function vigilarBoton(boton) {
  if (!boton) return;
  const leer = () => { const on = /s[ií]\s*$/i.test(boton.textContent.trim()); if (on !== sonidoOn) { sonidoOn = on; aplicar(); } };
  new MutationObserver(leer).observe(boton, { childList: true, characterData: true, subtree: true });
  leer();
}

// ---------- ambientes para los modos (se añaden a audio-nave.ROOMS) ----------
const SUPERFICIE_BASE = { verdanza: 'juegos', carmesi: 'recreativa', thalassa: 'proyeccion', gelida: 'biblioteca', izaro: 'ordenador', 'nix-aurea': 'recreativa', lumen: 'bitacora' };

function prepararAmbientes(A) {
  const R = A?.ROOMS; if (!R || R.__malkevnia) return;
  for (const [museo, base] of Object.entries(SUPERFICIE_BASE)) {
    const b = R[base] || R.pasillo; if (!b) continue;
    // fuera de la nave: sin motor, más aire y más eco; la música de la afición se queda
    R['sup-' + museo] = { ...b, name: 'Superficie · ' + museo, mood: 'Aire libre, ' + (b.mood || '').toLowerCase(), engine: 0, air: 0.7, airCutoff: 1400, reverb: 0.75, texture: null, floor: 'moqueta', events: {} };
  }
  if (R.puente) R.espacio = { ...R.puente, name: 'Espacio abierto', mood: 'Crucero entre estrellas', engine: 0.15, air: 0.05, music: 1, reverb: 0.85, texture: 'stars', events: { blip: 0.01 } };
  if (R.espacio) R.paseo = { ...R.espacio, name: 'Paseo espacial', mood: 'Vacío, solo el traje y las estrellas', engine: 0, air: 0, music: 0.7, reverb: 0.9, events: {} };
  // la historia trae todo su sonido, también el fondo: mientras dura, la nave se calla (y sigue viva, porque lo de ella sale por aquí)
  if (R.espacio) R.historia = { ...R.espacio, name: 'Silencio', mood: 'La nave, callada', engine: 0, air: 0, music: 0, reverb: 0.2, texture: null, events: {} };
  if (R.espacio) R.vuelo = { ...R.espacio, name: 'Vuelo libre', mood: 'A los mandos', engine: 0.35, music: 0.6 };
  Object.defineProperty(R, '__malkevnia', { value: true });
}

/** Fachada M.audio. `A` es el módulo audio-nave (la misma instancia que usa la nave). */
export function crearAudio(A, { salaActual }) {
  prepararAmbientes(A);
  let externo = null;  // bus para módulos nuevos, entra justo antes de la salida de audio-nave
  // volumen elegido por el capitán (menú de pausa), por capas; «ambiente» lleva también los motores
  const CAPAS = { master: ['master'], musica: ['musica'], ambiente: ['ambiente', 'motores'], efectos: ['efectos'] }, CLAVE = 'malkevnia.volumen';
  const vol = (() => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } })(), fabrica = {};
  for (const c of Object.keys(CAPAS)) { fabrica[c] = (() => { try { return A.getVolume(CAPAS[c][0]); } catch { return .7; } })() || .7; if (vol[c] != null) for (const l of CAPAS[c]) try { A.setVolume(l, vol[c]); } catch { /* capa desconocida */ } }
  const nivel = c => { const f = k => { const v = vol[k] ?? fabrica[k]; return (v * v) / (fabrica[k] * fabrica[k]); }; return (c === 'musica' ? .6 : .8) * f(CAPAS[c] ? c : 'efectos') * f('master'); };   // misma curva que audio-nave
  const contexto = () => { try { return A.getAnalyser()?.context || null; } catch { return null; } };
  const api = {
    get on() { return sonidoOn; },
    contextos,
    context: contexto,
    /** GainNode al que conectar fuentes nuevas. capa: 'efectos' | 'musica' | 'ambiente' (todas pasan por el silencio global). */
    bus(capa = 'efectos') {
      const ctx = contexto(); if (!ctx) return null;
      // audio-nave se silencia en su volumen general, que va antes del analizador: lo que entra aquí necesita el suyo
      if (!salidaExterna || salidaExterna.context !== ctx) { externo = {}; salidaExterna = ctx.createGain(); salidaExterna.gain.value = sonidoOn ? 1 : 0; salidaExterna.connect(A.getAnalyser()); }
      if (!externo[capa]) { const g = ctx.createGain(); g.gain.value = nivel(capa); g.connect(salidaExterna); externo[capa] = g; }
      return externo[capa];
    },
    /** Volumen de una capa, 0..1: 'master' | 'musica' | 'ambiente' | 'efectos'. Sin valor, lo lee. Se recuerda entre visitas. */
    volumen(capa, valor) {
      if (!CAPAS[capa]) return undefined;
      if (valor !== undefined) {
        vol[capa] = Math.min(1, Math.max(0, +valor || 0));
        for (const l of CAPAS[capa]) try { A.setVolume(l, vol[capa]); } catch { /* sin audio */ }
        for (const c in externo || {}) externo[c].gain.setTargetAtTime(nivel(c), externo[c].context.currentTime, .05);
        try { localStorage.setItem(CLAVE, JSON.stringify(vol)); } catch { /* sin almacenamiento */ }
      }
      return vol[capa] ?? fabrica[capa];
    },
    beep: k => { try { A.beep?.(k); } catch { /* sin audio todavía */ } },
    /** Compuerta de la esclusa ('out' al salir al casco, 'in' al volver); devuelve su duración en segundos. */
    airlock: dir => { try { return A.playAirlock?.(dir) ?? 0; } catch { return 0; } },
    /** Baja una capa un rato sin tocar el volumen del capitán (p. ej. durante una proyección). */
    duck: (capa, nivel) => { try { return A.duck?.(capa, nivel); } catch { return undefined; } },
    /** Cambia el ambiente: id de sala o 'espacio' | 'superficie:<museo>' */
    ambiente(id) {
      try {
        const st = A.getState?.(); if (!(st?.ready ?? st?.running)) return;
        if (id?.startsWith?.('superficie:')) id = 'sup-' + id.slice(11);
        if (A.ROOMS[id]) A.setRoom(id, { fade: 2.5 });
      } catch (e) { console.warn('ambiente', e); }
    },
    onChange(fn) { oyentes.add(fn); return () => oyentes.delete(fn); },
  };

  // modos a pantalla completa: superficie con su clima, vuelta a la sala al regresar
  addEventListener('malkevnia:mode', e => {
    const { mode, id } = e.detail || {};
    if (mode === 'superficie' && id) {
      // la nave no silencia audio-nave al bajar a una superficie: se cambia el clima sonoro
      setTimeout(() => api.ambiente('superficie:' + id), 50);
    } else if (mode === 'universo') {
      // el universo trae su música de viaje (reacciona al salto warp): se enciende si el capitán tiene sonido
      encenderSonidoUniverso();
    } else if (mode === 'nave') {
      const sala = id || salaActual();
      if (sala) setTimeout(() => api.ambiente(sala), 80);
    }
  });
  return api;
}

function encenderSonidoUniverso() {
  if (!sonidoOn) return;
  let n = 0;
  const t = setInterval(() => {
    const b = document.querySelector('.uv-root [data-k="snd"]');
    if (b && b.getAttribute('aria-pressed') !== 'true') { b.click(); clearInterval(t); }
    else if (b || ++n > 60) clearInterval(t);
  }, 250);
}

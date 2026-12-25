// montaje.js · extensión de «fenómenos» para La Malkevnia unificada (malkevnia-unificada/CONTRATO.md)
//   export default async function montar(M) → { dispose }
// Crea M.fenomenos = { adjuntar(host, opts) → soltar, soltar(), spawn(tipo, params), clima(on, opts), tipos, actual }.
// `host` es cualquier objeto con { scene, camera } y opcionales { renderer, ship | nave, composer, sol, escala, state, enSalto, on(), renderContext() }:
// la API que devuelven vuelo-libre.init() y createUniverse() vale tal cual. Se adjunta solo con el evento `modeready`
// ({ mode: 'vuelo' | 'universo', instancia }) y se suelta con `mode` → 'nave' (contrato de la nave unificada). Si el modo avisa antes, con
// `malkevnia:modomontado` (ya tiene escena, pero aún está compilando), se adjunta entonces y sus programas se compilan a la vez.
// En el vuelo libre no hay fenómenos durante saltos, aterrizajes ni en tierra (host.state distinto de 'vuelo'); en el universo,
// tampoco entre su evento 'jump' y el 'planet' de la llegada.
import { init, TIPOS } from './fenomenos.js';
import { crearPaseEfectos } from './pase.js';

const CLAVE = 'malkevnia.fenomenos.v1';
const FRECUENCIAS = { tranquila: [60, 120], normal: [25, 55], intensa: [8, 20] };
// Lo propio de cada modo. escala: la nave mide ~10 u en el vuelo libre y 12,4 u en el universo.
const MODOS = {
  vuelo: { escala: 1, sol: { posicion: [62000, 26000, 24000], radio: 2600 } },   // SUN_POS de vuelo-libre.js; si la instancia trae `sol`, manda ella
  // en el universo la nave está quieta ante cada mundo: solo fenómenos que se mueven por sí mismos, y más espaciados
  universo: { escala: 1.25, tipos: ['asteroides', 'cometa', 'pulsar', 'erupcion'], ritmo: 2 },
};
const FASE_BUS = { inicio: 'start', entrar: 'enter', salir: 'exit', impacto: 'hit', fin: 'end' };

function leerPrefs() {
  const def = { clima: true, frecuencia: 'normal', sonido: true };
  try { return { ...def, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch { return def; }
}
function guardarPrefs(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { } }

/** Dónde entra el pase de efectos: justo antes del que pinta en pantalla (OutputPass o equivalente), con la imagen aún lineal.
 *  Si fuera el último, el pase de salida del modo dejaría de aplicar su mapa de tonos y todo se vería oscuro. */
function indiceSalida(passes) {
  const i = passes.findIndex((p) => p.constructor?.name === 'OutputPass'); if (i >= 0) return i;
  let j = passes.length - 1; while (j > 0 && !passes[j].enabled) j--;
  return /Render|Bloom|Glow/.test(passes[j]?.constructor?.name || '') ? j + 1 : Math.max(0, j);
}

export default async function montar(M) {
  const prefs = leerPrefs();
  let actual = null; // { host, fen, pase, composer, offs: [] }

  function adjuntar(host, o = {}) {
    soltar();
    if (!host?.scene || !host?.camera) throw new Error('fenomenos: adjuntar(host) necesita host.scene y host.camera');
    const rc = host.renderContext?.() || {}, modo = MODOS[o.modo] || {};
    const renderer = o.renderer || host.renderer || rc.renderer || null;
    const pausa = () => (FRECUENCIAS[prefs.frecuencia] || FRECUENCIAS.normal).map((s) => s * (modo.ritmo || 1));
    let saltando = false;   // el universo avisa con 'jump' al salir hacia otro mundo y con 'planet' al llegar
    const puede = () => !saltando && !host.enSalto && (typeof host.state !== 'string' || host.state === 'vuelo');
    const composer = o.composer || host.composer || rc.composer, preparar = o.preparar || (typeof host.preparar === 'function' ? (x, q) => host.preparar(x, q) : null);
    const audio = !prefs.sonido ? false : (M.audio?.context ? { context: M.audio.context(), destino: M.audio.bus?.('efectos') } : true);
    const fen = init(host.scene, host.camera, {
      nave: o.nave || host.ship || host.nave || host.scene.getObjectByName?.('LaMalkevnia') || null,
      renderer, escala: o.escala ?? host.escala ?? modo.escala ?? 1,
      sol: o.sol ?? (typeof host.sol === 'function' ? () => host.sol() : host.sol) ?? modo.sol,   // sin ninguno, la dirección sale de la luz direccional de la escena
      hiperespacio: () => !!host.enSalto,
      calidad: M.calidad?.() ?? 'alta',
      audio,
      hud: o.hud ?? renderer?.domElement?.parentElement ?? undefined,
      modo: o.modo,                       // 'vuelo' | 'universo': coloca avisos y panel en los huecos del HUD de ese modo
      preparar, destino: () => composer?.readBuffer,   // en qué imagen se pinta la escena de este modo, para compilar lo que toca
      auto: o.auto ?? true,               // se engancha a scene.onBeforeRender: el modo no tiene que llamar a update()
      clima: false,
      ...(o.opciones || {}),
    });
    const opcionesClima = () => ({ pausa: pausa(), puede, ...(modo.tipos ? { tipos: modo.tipos } : {}) });
    fen.clima(prefs.clima, { ...opcionesClima(), primero: 12 * (modo.ritmo || 1) });
    const offs = [];
    if (typeof host.on === 'function') {
      for (const [ev, fn] of [['jump', () => { saltando = true; fen.terminarTodos(); }], ['planet', () => { saltando = false; }]]) { try { offs.push(host.on(ev, fn)); } catch { } }
    }
    // efectos de pantalla como postproceso si el modo expone su composer
    let pase = null;
    if (composer?.passes) {
      try { pase = crearPaseEfectos(fen); composer.insertPass(pase, indiceSalida(composer.passes)); }
      catch (e) { console.warn('fenomenos: sin pase de postproceso', e); pase = null; }
    }
    // el escudo y los efectos de pantalla empiezan apagados: se preparan ya, y así el primer impacto no trae un tirón
    fen.preparar(fen.raiz); if (pase?.dibujo) fen.preparar(pase.dibujo, { aparte: true });
    // eventos al bus de la nave (nombre propuesto al hilo de integración: `phenomenon`)
    offs.push(fen.onEvent((e) => {
      const fase = FASE_BUS[e.tipo]; if (!fase || !e.fenomeno) return;
      M.bus?.emit?.('phenomenon', { type: e.fenomeno, phase: fase, name: e.nombre || TIPOS.find((t) => t.id === e.fenomeno)?.nombre, intensity: e.intensidad });
    }));
    if (M.bus?.on) {
      offs.push(M.bus.on('quality', (d) => fen.setCalidad(d?.calidad || M.calidad?.())));
      offs.push(M.bus.on('pause', (d) => fen.pausar(!!d?.paused)));
      offs.push(M.bus.on('audio', (d) => fen.silenciar(!!d?.muted)));
    }
    actual = { host, fen, pase, composer, offs, opcionesClima };
    return soltar;
  }

  function soltar() {
    if (!actual) return;
    for (const off of actual.offs) { if (typeof off === 'function') try { off(); } catch { } }
    if (actual.pase && actual.composer) { try { actual.composer.removePass(actual.pase); actual.pase.dispose?.(); } catch { } }
    actual.fen.dispose(); actual = null;
  }

  const enModo = (d) => {
    try {
      if (d?.mode in MODOS && d.instancia?.scene) { if (actual?.host !== d.instancia) adjuntar(d.instancia, { escala: d.escala, modo: d.mode }); }
      else if (d?.mode && !(d.mode in MODOS)) soltar();
    } catch (e) { console.warn('fenomenos:', e); }
  };
  const offModeReady = M.bus?.on?.('modeready', enModo), alMontar = (e) => enModo(e.detail); addEventListener('malkevnia:modomontado', alMontar);
  const offMode = M.bus?.on?.('mode', (d) => { if (d?.mode && !(d.mode in MODOS)) soltar(); else if (d?.instancia?.scene) enModo(d); });
  // si ya estamos en un modo de vuelo al montar
  if (M.modos?.actual in MODOS && M.modos?.instancia?.scene) enModo({ mode: M.modos.actual, instancia: M.modos.instancia });

  // ajustes en el menú de pausa
  if (M.pausa?.seccion) {
    const nodo = document.createElement('div');
    nodo.innerHTML = `<label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-k="clima"> Clima espacial dinámico en vuelo</label>
      <label style="display:flex;gap:8px;align-items:center;margin:4px 0">Frecuencia <select data-k="frecuencia"><option value="tranquila">Tranquila</option><option value="normal">Normal</option><option value="intensa">Intensa</option></select></label>
      <label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-k="sonido"> Sonido de los fenómenos</label>`;
    const c = nodo.querySelector('[data-k="clima"]'), f = nodo.querySelector('[data-k="frecuencia"]'), s = nodo.querySelector('[data-k="sonido"]');
    c.checked = prefs.clima; f.value = prefs.frecuencia; s.checked = prefs.sonido;
    c.onchange = () => { prefs.clima = c.checked; guardarPrefs(prefs); actual?.fen.clima(prefs.clima, actual.opcionesClima()); };
    f.onchange = () => { prefs.frecuencia = f.value; guardarPrefs(prefs); if (prefs.clima) actual?.fen.clima(true, actual.opcionesClima()); };
    s.onchange = () => { prefs.sonido = s.checked; guardarPrefs(prefs); actual?.fen.silenciar(!prefs.sonido); };
    M.pausa.seccion('Clima espacial', nodo);
  }

  M.fenomenos = {
    adjuntar, soltar, tipos: TIPOS,
    get actual() { return actual?.fen || null; },
    spawn: (tipo, params) => actual?.fen.spawn(tipo, params) || null,
    clima: (on = true, o = {}) => actual?.fen.clima(on, { ...actual.opcionesClima(), ...o }),
  };
  return { dispose() { soltar(); offMode?.(); offModeReady?.(); removeEventListener('malkevnia:modomontado', alMontar); delete M.fenomenos; } };
}

// montaje.js · extensión de «fenómenos» para La Malkevnia unificada (malkevnia-unificada/CONTRATO.md)
//   export default async function montar(M) → { dispose }
// Crea M.fenomenos = { adjuntar(host, opts) → soltar, soltar(), spawn(tipo, params), clima(on, opts), tipos, actual }.
// `host` es cualquier objeto con { scene, camera } y opcionales { renderer, ship | nave, composer, sol, escala }:
// la API que devuelve vuelo-libre.init() vale tal cual. Se adjunta solo con el evento `modeready`
// ({ mode: 'vuelo' | 'universo', instancia }) y se suelta con `mode` → 'nave' (contrato de la nave unificada).
import { init, TIPOS } from './fenomenos.js';
import { crearPaseEfectos } from './pase.js';

const CLAVE = 'malkevnia.fenomenos.v1';
const FRECUENCIAS = { tranquila: [60, 120], normal: [25, 55], intensa: [8, 20] };
const FASE_BUS = { inicio: 'start', entrar: 'enter', salir: 'exit', impacto: 'hit', fin: 'end' };

function leerPrefs() {
  const def = { clima: true, frecuencia: 'normal', sonido: true };
  try { return { ...def, ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }; } catch { return def; }
}
function guardarPrefs(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { } }

export default async function montar(M) {
  const prefs = leerPrefs();
  let actual = null; // { fen, pase, composer, offs: [] }

  function adjuntar(host, o = {}) {
    soltar();
    if (!host?.scene || !host?.camera) throw new Error('fenomenos: adjuntar(host) necesita host.scene y host.camera');
    const renderer = o.renderer || host.renderer || null;
    const audio = !prefs.sonido ? false : (M.audio?.context ? { context: M.audio.context(), destino: M.audio.bus?.('efectos') } : true);
    const fen = init(host.scene, host.camera, {
      nave: o.nave || host.ship || host.nave || null,
      renderer, escala: o.escala ?? host.escala ?? 1,
      sol: o.sol ?? host.sol,
      calidad: M.calidad?.() ?? 'alta',
      audio,
      hud: o.hud ?? renderer?.domElement?.parentElement ?? undefined,
      modo: o.modo,                       // 'vuelo' | 'universo': coloca avisos y panel en los huecos del HUD de ese modo
      auto: o.auto ?? true,               // se engancha a scene.onBeforeRender: el modo no tiene que llamar a update()
      clima: prefs.clima ? { pausa: FRECUENCIAS[prefs.frecuencia] || FRECUENCIAS.normal, primero: 12 } : false,
      ...(o.opciones || {}),
    });
    const offs = [];
    // efectos de pantalla como postproceso si el modo expone su composer
    let pase = null; const composer = o.composer || host.composer;
    if (composer?.passes) {
      try { pase = crearPaseEfectos(fen); const i = composer.passes.findIndex((p) => p.constructor?.name === 'OutputPass'); i >= 0 ? composer.insertPass(pase, i) : composer.addPass(pase); }
      catch (e) { console.warn('fenomenos: sin pase de postproceso', e); pase = null; }
    }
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
    actual = { fen, pase, composer, offs };
    return soltar;
  }

  function soltar() {
    if (!actual) return;
    for (const off of actual.offs) { try { off?.(); } catch { } }
    if (actual.pase && actual.composer) { try { actual.composer.removePass(actual.pase); actual.pase.dispose?.(); } catch { } }
    actual.fen.dispose(); actual = null;
  }

  const MODOS_VUELO = { vuelo: 1, universo: 1.25 };   // escala: la nave mide ~10 u en el vuelo libre y 12,4 u en el universo
  const enModo = (d) => {
    try {
      if (d?.mode in MODOS_VUELO && d.instancia?.scene) adjuntar(d.instancia, { escala: d.escala ?? MODOS_VUELO[d.mode], modo: d.mode });
      else if (d?.mode && !(d.mode in MODOS_VUELO)) soltar();
    } catch (e) { console.warn('fenomenos:', e); }
  };
  const offModeReady = M.bus?.on?.('modeready', enModo);
  const offMode = M.bus?.on?.('mode', (d) => { if (d?.mode && !(d.mode in MODOS_VUELO)) soltar(); else if (d?.instancia?.scene) enModo(d); });
  // si ya estamos en un modo de vuelo al montar
  if (M.modos?.actual in MODOS_VUELO && M.modos?.instancia?.scene) enModo({ mode: M.modos.actual, instancia: M.modos.instancia });

  // ajustes en el menú de pausa
  if (M.pausa?.seccion) {
    const nodo = document.createElement('div');
    nodo.innerHTML = `<label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-k="clima"> Clima espacial dinámico en vuelo</label>
      <label style="display:flex;gap:8px;align-items:center;margin:4px 0">Frecuencia <select data-k="frecuencia"><option value="tranquila">Tranquila</option><option value="normal">Normal</option><option value="intensa">Intensa</option></select></label>
      <label style="display:flex;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-k="sonido"> Sonido de los fenómenos</label>`;
    const c = nodo.querySelector('[data-k="clima"]'), f = nodo.querySelector('[data-k="frecuencia"]'), s = nodo.querySelector('[data-k="sonido"]');
    c.checked = prefs.clima; f.value = prefs.frecuencia; s.checked = prefs.sonido;
    c.onchange = () => { prefs.clima = c.checked; guardarPrefs(prefs); actual?.fen.clima(prefs.clima, { pausa: FRECUENCIAS[prefs.frecuencia] }); };
    f.onchange = () => { prefs.frecuencia = f.value; guardarPrefs(prefs); if (prefs.clima) actual?.fen.clima(true, { pausa: FRECUENCIAS[prefs.frecuencia] }); };
    s.onchange = () => { prefs.sonido = s.checked; guardarPrefs(prefs); actual?.fen.silenciar(!prefs.sonido); };
    M.pausa.seccion('Clima espacial', nodo);
  }

  M.fenomenos = {
    adjuntar, soltar, tipos: TIPOS,
    get actual() { return actual?.fen || null; },
    spawn: (tipo, params) => actual?.fen.spawn(tipo, params) || null,
    clima: (on = true, o = {}) => actual?.fen.clima(on, { pausa: FRECUENCIAS[prefs.frecuencia], ...o }),
  };
  return { dispose() { soltar(); offMode?.(); offModeReady?.(); delete M.fenomenos; } };
}

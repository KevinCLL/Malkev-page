/* =====================================================================
   La Malkevnia · Piezas que comparten la demo del modo VR y la nave
   ---------------------------------------------------------------------
   crearSonidos(contexto, destino?)   → (tipo) => void   avisos cortos sintetizados
   formularioAjustes(vr, claves?)     → nodo             ajustes de confort en HTML
   ===================================================================== */
import { OPCIONES, ETIQUETAS, GRUPOS } from './vr.js';

/** Sonidos de la interfaz VR. `contexto` y `destino` pueden ser funciones: se leen al sonar, no al crear. */
export function crearSonidos(contexto, destino = null, volumen = 1) {
  const leer = v => (typeof v === 'function' ? v() : v);
  const tono = (f, dur, vol, tipo = 'sine', fin = null) => {
    const a = leer(contexto); if (!a || a.state !== 'running') return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = tipo; o.frequency.setValueAtTime(f, t); if (fin) o.frequency.exponentialRampToValueAtTime(fin, t + dur);
    g.gain.setValueAtTime(vol * volumen, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(leer(destino) || a.destination); o.start(); o.stop(t + dur + 0.02);
  };
  const S = {
    hover: () => tono(1400, 0.03, 0.012), click: () => tono(880, 0.06, 0.04, 'triangle'),
    abrir: () => tono(520, 0.14, 0.04, 'sine', 780), cerrar: () => tono(700, 0.12, 0.035, 'sine', 420),
    usar: () => tono(660, 0.08, 0.04, 'triangle'), coger: () => tono(300, 0.1, 0.05, 'square', 420), soltar: () => tono(380, 0.1, 0.04, 'square', 260),
    salto: () => tono(220, 0.25, 0.05, 'sawtooth', 880), giro: () => tono(500, 0.04, 0.015), error: () => tono(180, 0.16, 0.05, 'square', 140),
  };
  return tipo => { try { S[tipo]?.(); } catch { /* sin audio */ } };
}

const CSS = `
.vr-ajustes{display:grid;gap:12px}
.vr-ajustes .vr-fila{display:grid;grid-template-columns:minmax(120px,150px) 1fr;gap:6px 14px;align-items:center}
.vr-ajustes .vr-rot{font:500 13px var(--f-body,system-ui);color:var(--muted,#a99cd6)}
.vr-ajustes .vr-seg{display:flex;flex-wrap:wrap;gap:6px}
.vr-ajustes .vr-seg button{font:600 11.5px var(--f-mono,monospace);letter-spacing:.03em;color:var(--text,#e9e2ff);background:rgba(255,255,255,.03);border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;padding:7px 11px;min-height:32px;cursor:pointer}
.vr-ajustes .vr-seg button[aria-pressed="true"]{background:rgba(181,155,255,.24);border-color:var(--accent,#b59bff);color:#fff}
.vr-ajustes .vr-seg button:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:3px}
@media (pointer:coarse){.vr-ajustes .vr-seg button{min-height:44px;padding-inline:14px}}
@media (max-width:480px){.vr-ajustes .vr-fila{grid-template-columns:1fr}}`;

/** Los mismos ajustes del menú de dentro del casco, en HTML. Se mantiene al día con vr.on('change'). */
export function formularioAjustes(vr, claves = GRUPOS.xr) {
  if (!document.getElementById('vr-ajustes-css')) { const st = document.createElement('style'); st.id = 'vr-ajustes-css'; st.textContent = CSS; document.head.appendChild(st); }
  const caja = document.createElement('div'); caja.className = 'vr-ajustes';
  for (const k of claves) {
    const fila = document.createElement('div'), rot = document.createElement('span'), seg = document.createElement('div');
    fila.className = 'vr-fila'; rot.className = 'vr-rot'; rot.id = `vr-rot-${k}-${Math.random().toString(36).slice(2, 7)}`; rot.textContent = ETIQUETAS[k];
    seg.className = 'vr-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-labelledby', rot.id);
    for (const [v, texto] of OPCIONES[k]) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.dataset.v = v; b.textContent = texto;
      b.addEventListener('click', () => vr.set({ [k]: v })); seg.appendChild(b);
    }
    fila.append(rot, seg); caja.appendChild(fila);
  }
  const pintar = (s = vr.settings) => { for (const b of caja.querySelectorAll('button[data-k]')) b.setAttribute('aria-pressed', String(s[b.dataset.k] === b.dataset.v)); };
  pintar(); vr.on('change', pintar);
  return caja;
}

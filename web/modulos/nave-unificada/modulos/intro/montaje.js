// montaje.js · Cinemática de arranque y pantallas de carga en La Malkevnia unificada (CONTRATO.md, secciones 2 y 7).
//
//   { id: 'intro', nombre: 'Cinemática de arranque', entrada: '../modulos/intro/montaje.js', requiere: ['../universo-3d/ship.js'] }
//
// No es crítico para arrancar: si falla, EMBARCAR entra en el puente como siempre. Monta tres cosas:
//   1. la cinemática al embarcar (apertura.js): EMBARCAR → cinemática → la cámara baja al puente;
//   2. la pantalla de carga mientras se abre un modo a pantalla completa (universo, vuelo libre, lanzadera, paseo…);
//   3. un bloque en el menú de pausa para volver a verla y decidir cuándo sale.
import * as apertura from './apertura.js';
import { loadingScreen } from './carga.js';
import { preferenciaIntro, setPreferenciaIntro } from './preferencias.js';

const OPCIONES = [['primera', 'La primera vez'], ['siempre', 'Siempre'], ['nunca', 'Nunca']];

// Título y frase de cada modo mientras se prepara. Los que no estén aquí salen con un texto genérico.
const MODOS = {
  universo: ['Viaje por el universo', 'Cartografiando mundos…'],
  vuelo: ['Vuelo libre', 'Calentando los motores…'],
  superficie: ['Descenso en la Libélula', 'Buscando dónde posarse…'],
  paseo: ['Paseo espacial', 'Comprobando el traje…'],
  sistema: ['Cartografía estelar', 'Desplegando la carta…'],
  orbitas: ['Planetario', 'Poniendo los planetas en órbita…'],
  atlas: ['Atlas de mundos exóticos', 'Abriendo el catálogo…'],
};
// La nave avisa con modeready en estos tres; en los demás solo si los abre M.modos.entrar (crea .mk-modo)
const AVISAN = new Set(['universo', 'vuelo', 'superficie']);

const CSS = `
.mki-ajustes{display:grid;gap:12px;font:500 13px/1.4 var(--f-body,sans-serif);color:var(--text,#e9e2ff)}
.mki-ajustes fieldset{margin:0;padding:0;border:0;min-width:0;display:grid;gap:8px}
.mki-ajustes legend{padding:0;margin-bottom:8px}
.mki-ajustes .mki-op{display:flex;flex-wrap:wrap;gap:6px}
.mki-ajustes .mki-op button{min-height:34px;padding:6px 14px;border-radius:999px;border:1px solid var(--line,rgba(170,140,255,.28));background:transparent;color:var(--text,#e9e2ff);
  font:600 12px var(--f-mono,monospace);letter-spacing:.03em;cursor:pointer;transition:background .2s,border-color .2s}
.mki-ajustes .mki-op button:hover{border-color:var(--accent,#b59bff)}
.mki-ajustes .mki-op button[aria-pressed="true"]{background:var(--accent,#b59bff);border-color:var(--accent,#b59bff);color:var(--void,#07050f)}
.mki-ajustes .mki-ver{justify-self:start;padding:10px 18px;font-size:12px}
.mki-ajustes :focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
@media (pointer:coarse){.mki-ajustes .mki-op button,.mki-ajustes .mki-ver{min-height:var(--toque,44px)}}
`;

export default async function montar(M) {
  if (!M?.scene || typeof M.onFrame !== 'function') throw new Error('Cinemática: falta la nave');
  const desmontar = [];

  apertura.conectar(M);
  desmontar.push(() => apertura.dispose());

  // avisos (logros, misiones) que lleguen durante la cinemática: se enseñan al aterrizar
  if (M.hud?.toast) {
    const hud = M.hud, original = hud.toast, cola = [];
    hud.toast = (...a) => { if (!apertura.enCurso()) return original(...a); cola.push(a); return document.createElement('div'); };
    const off = M.bus?.on?.('mode', (d) => {
      if ((d?.mode || 'nave') !== 'nave' || !cola.length) return;
      cola.splice(0).slice(-3).forEach((a, i) => setTimeout(() => original(...a), 2600 + i * 900));
    });
    desmontar.push(() => { off?.(); if (hud.toast !== original) hud.toast = original; });
  }

  desmontar.push(vigilarModos(M));
  if (M.pausa?.seccion) desmontar.push(M.pausa.seccion('Cinemática de arranque', ajustes()));

  return {
    ver: apertura.ver,
    get enCurso() { return apertura.enCurso(); },
    dispose() { for (const f of desmontar.reverse()) { try { f?.(); } catch (e) { console.warn(e); } } },
  };
}

// ------------------------------------------------------------ pantalla de carga de los modos a pantalla completa
// Cuánto tarda en salir depende de lo que tardó ese viaje la última vez: en uno que se abre enseguida saldría como un destello entre dos negros.
const TARDAN = 'malkevnia.tardan', leer = () => { try { return JSON.parse(localStorage.getItem(TARDAN)) || {}; } catch { return {}; } };
const retardoDe = (viaje) => { const ms = leer()[viaje]; return !ms ? 1400 : ms < 1700 ? 2000 : 500; };
const apuntar = (viaje, ms) => { try { localStorage.setItem(TARDAN, JSON.stringify({ ...leer(), [viaje]: Math.round(ms) })); } catch { /* sin guardar */ } };

function vigilarModos(M) {
  if (!M.bus?.on) return () => {};
  let carga = null, tope = 0, abriendo = null;
  const cerrar = (duracion = 650) => { clearTimeout(tope); const c = carga; carga = null; c?.hide({ duracion }); };
  const offModo = M.bus.on('mode', (d) => {
    const modo = d?.mode || 'nave';
    cerrar(300); abriendo = null;
    if (modo === 'nave' || modo === 'intro' || modo === 'xr') return;
    const este = abriendo = { modo, t: performance.now() };
    queueMicrotask(() => { if (abriendo === este) sacar(modo, d); });   // M.modos.entrar cuelga su .mk-modo justo después de avisar
  });
  const sacar = (modo, d) => {
    if (!AVISAN.has(modo) && !document.querySelector('.mk-modo')) return;   // nadie diría cuándo quitarla
    if (document.querySelector('.mkc[data-viaje]:not(.mkc-fuera)')) return;   // el viaje ha sacado ya la suya, con su progreso (la bajada a un planeta)
    const [titulo, texto] = MODOS[modo] || ['Un momento', 'Preparando…'];
    const planeta = d.id && AVISAN.has(modo) ? (M.planetas?.porId?.(d.id)?.nombre || null) : null;
    carga = loadingScreen(document.body, { titulo: planeta || titulo, antetitulo: planeta ? titulo : undefined, texto, pasos: false, indeterminada: true, quieta: M.calidad?.() === 'baja', retardo: retardoDe(modo) });
    tope = setTimeout(cerrar, 25000);
  };
  const offListo = M.bus.on('modeready', () => { if (carga?.escondida) cerrar(0); });
  const alAbrir = () => { cerrar(); if (abriendo) apuntar(abriendo.modo, performance.now() - abriendo.t); abriendo = null; }; addEventListener('malkevnia:cortina', alAbrir);
  return () => { offModo?.(); offListo?.(); removeEventListener('malkevnia:cortina', alAbrir); cerrar(0); };
}

// ------------------------------------------------------------ menú de pausa
function ajustes() {
  const nodo = document.createElement('div'); nodo.className = 'mki-ajustes';
  nodo.innerHTML = `<style>${CSS}</style><fieldset><legend>Al embarcar, verla</legend><div class="mki-op"></div></fieldset>
    <button type="button" class="btn ghost mki-ver">Ver la cinemática</button>`;
  const caja = nodo.querySelector('.mki-op');
  const pintar = () => { const p = preferenciaIntro(); for (const b of caja.children) b.setAttribute('aria-pressed', String(b.dataset.v === p)); };
  for (const [v, texto] of OPCIONES) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = texto;
    b.addEventListener('click', () => { setPreferenciaIntro(v); pintar(); });
    caja.appendChild(b);
  }
  pintar();
  nodo.querySelector('.mki-ver').addEventListener('click', () => {
    document.getElementById('resume')?.click();   // cierra la pausa como «Seguir» y, al acabar, se vuelve al mismo sitio
    apertura.ver();
  });
  return nodo;
}

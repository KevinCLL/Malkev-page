// apertura.js · Engancha la cinemática al botón EMBARCAR de la nave unificada y aterriza en el puente.
//
// Es ligero a propósito (sin Three.js): conviene que unificada/previo.js lo importe antes que la nave, para que la
// cinemática salga aunque el capitán embarque a los dos segundos:
//
//   import('../modulos/intro/apertura.js').catch(() => {});
//
// montaje.js (la extensión) también lo usa y le pasa la API completa. Si algo falla, se entra en el puente como siempre.
//
// Qué hace al recibir malkevnia:start:
//   1. tapa el puente al momento (canvas propio, z 30), para la nave (M.suspend, setAway) y emite mode 'intro';
//   2. toca la banda sonora en M.audio.bus('musica'), con el ambiente de la nave en silencio;
//   3. al acabar o saltar, enciende la nave debajo del fundido y baja la cámara hasta los ojos del capitán.
import { loadingScreen } from './carga.js';
import { debeVerseIntro, introEnURL, marcarIntroVista, preferenciaIntro } from './preferencias.js';

const PRE = 'malkevnia:';
const CAPAS_NAVE = ['motores', 'ambiente', 'musica', 'efectos'];
const OJOS = 1.65;                      // altura de los ojos del capitán en la nave
const ESPERA_CARGA = 12000;             // si se embarca antes de tiempo, lo máximo que se espera a que la nave termine de cargar

const $ = (id) => document.getElementById(id);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const raiz = document.documentElement;
const reducido = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const suave = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const intenta = (fn, aviso) => { try { return fn(); } catch (e) { console.warn('cinemática' + (aviso ? ' · ' + aviso : ''), e); return undefined; } };

// La API de la nave. Hasta que montaje.js pasa la completa vale la pública (window.Malkevnia).
let api = null;
const M = () => api || window.Malkevnia || {};
const embarcado = () => !!$('start')?.hidden;

let enganchada = false, prep = null, activa = null, cargada = false;

const CSS = `
#mk-intro{position:fixed;inset:0;z-index:30;background:#05040b;visibility:hidden;pointer-events:none}
#mk-intro.mk-ve{visibility:visible;pointer-events:auto}
#mk-intro canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
html.mk-cine .hud,html.mk-cine #mk-barra,html.mk-cine #mk-pildoras,html.mk-cine #mk-toasts{opacity:0!important}
html.mk-cine-sale .hud,html.mk-cine-sale #mk-barra,html.mk-cine-sale #mk-pildoras,html.mk-cine-sale #mk-toasts{transition:opacity 1.3s ease!important}
`;

// ------------------------------------------------------------ ¿toca?
function toca() {
  const url = introEnURL();
  if (url != null) return url;
  const d = window.MALKEVNIA_DESTINO;
  if (d && !d.vacio) {
    if (d.modo || d.museo || d.plano) return false;           // un enlace directo a un modo va directo
    return preferenciaIntro() === 'siempre';                  // y a una sala, salvo que se quiera ver siempre
  }
  return debeVerseIntro();
}

// ------------------------------------------------------------ preparación (descarga, sombreadores y ensayo) en segundo plano
/** Calidad según la nave. Al abrir la página la capa aún no ha publicado M.calidad(): se pregunta al módulo de rendimiento, que ya conoce la tarjeta gráfica. */
async function calidadDeLaNave() {
  if (typeof M().calidad === 'function') return M().calidad();
  try {
    const RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href);
    const nivel = RP.ajustes?.()?.nombre || RP.detect?.(M().renderer)?.recomendado;
    return { bajo: 'baja', medio: 'media', alto: 'alta', ultra: 'alta' }[nivel] || 'auto';
  } catch { return 'auto'; }
}
function preparar() {
  if (prep) return prep;
  if (!document.querySelector('style[data-mk-intro]')) { const s = document.createElement('style'); s.dataset.mkIntro = '1'; s.textContent = CSS; document.head.appendChild(s); }
  const marco = document.createElement('div'); marco.id = 'mk-intro';
  const canvas = document.createElement('canvas');
  marco.appendChild(canvas); document.body.appendChild(marco);
  const p = { marco, canvas, intro: null, lista: false, fallo: null, avance: 0 };
  prep = p;
  p.listo = (async () => {
    const [{ prepararIntro }, calidad] = await Promise.all([import('./intro.js'), calidadDeLaNave()]);
    if (p.descartada) throw new Error('descartada');
    p.intro = prepararIntro(canvas, {
      container: marco,
      calidad,
      audio: audioDeLaNave,
      sonido,
      zIndex: 31,
      onProgress: (v) => { p.avance = v; },
      onFinished: (d) => p.alTerminar?.(d),
    });
    await p.intro.ready;
    p.lista = true;
    performance.mark?.('malkevnia:intro-lista');      // para medir la carga
    return true;
  })();
  p.listo.catch((e) => { p.fallo = e; if (!p.descartada) console.warn('cinemática: no se pudo preparar', e); });
  return p;
}
function descartar(p = prep) {
  if (!p) return;
  p.descartada = true;
  intenta(() => p.intro?.dispose());
  p.marco.remove();
  if (prep === p) prep = null;
}

// ------------------------------------------------------------ sonido: el de la nave, con su único interruptor
const sonidoOn = () => { const A = M().audio; return A && 'on' in A ? !!A.on : /s[ií]\s*$/i.test($('sound')?.textContent || ''); };
const sonido = {
  get on() { return sonidoOn(); },
  alternar() { if (activa) activa.tocoSonido = true; $('sound')?.click(); },
  alCambiar(fn) { addEventListener(PRE + 'audio', fn); return () => removeEventListener(PRE + 'audio', fn); },
};
async function audioDeLaNave() {
  const t0 = performance.now();
  while (activa && performance.now() - t0 < 25000) {
    const A = M().audio, ctx = intenta(() => A?.context?.());
    const bus = ctx && intenta(() => A.bus('musica'));
    if (bus) return { context: ctx, destino: bus, volumen: 1.5 };   // el bus de música va al 60 %
    // embarcó antes de que llegara el audio de la nave: se enciende como si hubiera pulsado «Sonido»
    if (!activa.tocoSonido && performance.now() - t0 > 700 && window.AudioNave && A && !sonidoOn()) { activa.tocoSonido = true; $('sound')?.click(); }
    await espera(80);
  }
  return null;
}
let nivelesPrevios = null;
function callarNave() {
  const A = window.AudioNave;
  nivelesPrevios = intenta(() => ({ ...A?.getState?.().ducks })) || {};
  for (const c of CAPAS_NAVE) intenta(() => A?.duck?.(c, 0, { fade: 0.05 }));
}
const devolverVoz = () => { for (const c of CAPAS_NAVE) intenta(() => window.AudioNave?.duck?.(c, nivelesPrevios?.[c] ?? 1, { fade: 2.4 })); };

// ------------------------------------------------------------ tomar y devolver el control de la nave
const soltarRaton = () => { if (activa && document.pointerLockElement) document.exitPointerLock(); };
function tomarNave() {
  raiz.classList.remove('mk-cine-sale');
  raiz.classList.add('mk-cine');
  intenta(() => M().suspend?.(), 'suspend');
  document.addEventListener('pointerlockchange', soltarRaton);
  soltarRaton();
  intenta(() => M().setMode?.('intro', 'intro'), 'mode');
  intenta(() => window.__cm?.setEnabled?.(false));
  callarNave();
}
/** La nave deja de pintar mientras no se ve: ni detrás de la cinemática ni de su pantalla de carga, que sin tarjeta gráfica tardaba más del
 *  doble en irse. Con extensiones a medio montar no: alguna espera a que pasen fotogramas. */
const pararNave = () => { if (activa && !activa.terminada && cargada) intenta(() => M().setAway?.(true), 'setAway'); };
async function encenderNave({ aterrizar }) {
  const N = M();
  intenta(() => N.setAway?.(false), 'setAway');
  intenta(() => N.setMode?.('nave', N.lastRoom?.id ?? null), 'mode');
  const pose = aterrizar ? intenta(() => aterrizaje(N), 'aterrizaje') : null;
  await fotogramas(3, 2500);
  return pose;
}
function devolverNave() {
  document.removeEventListener('pointerlockchange', soltarRaton);
  intenta(() => window.__cm?.setEnabled?.(true));
  intenta(() => M().resume?.(), 'resume');
  devolverVoz();
  raiz.classList.add('mk-cine-sale');
  setTimeout(() => raiz.classList.remove('mk-cine'), 900);
  setTimeout(() => { if (!activa) raiz.classList.remove('mk-cine-sale'); }, 2600);
}
/** Espera a que la nave pinte n fotogramas (debajo del fundido). */
function fotogramas(n, tope) {
  const N = M();
  if (typeof N.onFrame !== 'function') return espera(120);
  return new Promise((r) => {
    let k = 0; const fin = () => { off?.(); clearTimeout(t); r(); };
    const t = setTimeout(fin, tope);
    const off = N.onFrame(() => { if (++k >= n) fin(); });
  });
}

/** La cámara entra por la claraboya: baja del techo a los ojos del capitán y levanta la vista hacia proa. */
function aterrizaje(N) {
  const pl = N.player;
  if (!pl || reducido() || pl.seated || pl.eye != null || (N.lastRoom && N.lastRoom.id !== 'puente') || typeof N.onFrame !== 'function') return null;
  const ALTO = 2.62, CABEZA = -0.44, DUR = 3.4;
  const cabeza0 = pl.pitch || 0;
  let miCabeza = pl.pitch = CABEZA, miOjo = pl.eye = ALTO, t = 0, enMarcha = false, manda = true;
  const off = N.onFrame((_, dt) => {
    if (!enMarcha) return;
    t += Math.min(dt, 0.05);
    const u = 1 - Math.pow(1 - Math.min(1, t / DUR), 3);
    if (pl.eye !== miOjo) { off(); return; }                                   // se ha sentado, o alguien ha movido la cámara
    if (manda && Math.abs(pl.pitch - miCabeza) > 1e-4) manda = false;          // el capitán ya mira por su cuenta
    if (manda) miCabeza = pl.pitch = CABEZA + (cabeza0 - CABEZA) * suave(t / (DUR * 0.92));
    if (t >= DUR) { pl.eye = undefined; if (manda) pl.pitch = cabeza0; off(); return; }
    miOjo = pl.eye = ALTO + (OJOS - ALTO) * u;
  });
  return { empieza() { enMarcha = true; } };
}

// ------------------------------------------------------------ reproducción
/**
 * Reproduce la cinemática ahora mismo. aterrizar: baja la cámara al puente al acabar (al embarcar); en las repeticiones
 * se vuelve a donde se estaba. Devuelve una promesa que se cumple ya de vuelta en la nave.
 */
function reproducir({ aterrizar = false, alEmbarcar = false } = {}) {
  if (activa) return activa.fin;
  const p = preparar();
  const a = activa = { tocoSonido: false, terminada: false };
  let acabar; a.fin = new Promise((r) => { acabar = r; });
  tomarNave();

  let pose = null, carga = null;
  const cerrar = (datos) => { if (activa === a) activa = null; if (prep === p) prep = null; p.marco.remove(); acabar(datos); };
  p.alTerminar = async (datos) => {   // con la pantalla tapada por el fundido de la cinemática
    a.terminada = true;
    marcarIntroVista();
    p.marco.classList.remove('mk-ve');
    pose = await encenderNave({ aterrizar });
    activa = null;
    devolverNave();
    pose?.empieza();
    p.intro.finished.then(() => cerrar(datos));
  };
  const arrancar = () => { pararNave(); p.marco.classList.add('mk-ve'); p.intro.start(); };

  if (p.lista && (!alEmbarcar || cargada)) { arrancar(); return a.fin; }   // dentro del clic: nada de esperas

  // Todavía no está lista (se ha embarcado muy pronto, o es una repetición): pantalla de carga encima de todo
  carga = loadingScreen(document.body, {
    titulo: alEmbarcar ? 'Encendiendo la nave' : 'Cinemática de arranque', texto: 'Preparando los sistemas…', pasos: false, frases: alEmbarcar ? undefined : false,
  });
  pararNave();
  let decide; const cancelada = new Promise((r) => { decide = r; });
  const quitarEnlace = carga.addLink(alEmbarcar ? 'Entrar sin cinemática' : 'Volver a la nave', () => decide('salta'));
  const teclaEsc = (e) => { if (e.key !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); decide('salta'); };
  addEventListener('keydown', teclaEsc, true);
  const reloj = setInterval(() => {
    const nave = alEmbarcar && !cargada ? avanceNave() : 1;
    carga.setProgress(0.62 * nave + 0.38 * p.avance, nave < 1 ? textoNave() : 'Preparando la cinemática…');
  }, 150);
  const lista = p.listo.then(() => 'si', () => 'no');
  const nave = !alEmbarcar || cargada ? Promise.resolve() : Promise.race([new Promise((r) => addEventListener(PRE + 'loaded', r, { once: true })), espera(ESPERA_CARGA)]);
  Promise.race([Promise.all([lista, nave]).then(([l]) => l), cancelada, espera(ESPERA_CARGA * 2).then(() => 'no')]).then(async (que) => {
    clearInterval(reloj); removeEventListener('keydown', teclaEsc, true);
    if (que === 'si') { quitarEnlace(); carga.setProgress(1, 'Todo listo.'); await espera(260); arrancar(); await espera(60); carga.hide({ duracion: 700 }); return; }
    // sin cinemática: a la nave directamente (si ha sido por tardar o por un fallo, se intentará la próxima vez)
    descartar(p);
    if (que === 'salta' && alEmbarcar) marcarIntroVista();
    pose = await encenderNave({ aterrizar: false });
    activa = null; devolverNave();
    await carga.hide({ duracion: 600 });
    acabar({ saltada: true });
  });
  return a.fin;
}

// avance de la carga de la nave, tal como lo pinta su pantalla de inicio
function avanceNave() {
  const barra = document.querySelector('#mk-carga i'), v = barra ? parseFloat(barra.style.width) / 100 : NaN;
  if (Number.isFinite(v)) return Math.min(1, v);
  const m = ($('loadStatus')?.textContent || '').match(/(\d+)\s+de\s+(\d+)/);
  return m ? 0.6 * m[1] / m[2] : 0.05;
}
const textoNave = () => ($('loadStatus')?.textContent || '').trim() || 'Poniendo los sistemas en línea…';

// ------------------------------------------------------------ enganche
function alEmbarcar() {
  if (activa) return;
  if (!toca()) { descartar(); return; }
  reproducir({ aterrizar: true, alEmbarcar: true });
}
function enganchar() {
  if (enganchada) return;
  enganchada = true;
  addEventListener(PRE + 'loaded', () => { cargada = true; pararNave(); }, { once: true });
  if (embarcado()) return;                                  // ya estaba andando por la nave: no se le interrumpe
  addEventListener(PRE + 'start', alEmbarcar, { once: true });
  const pronto = () => { if (!embarcado() && toca()) preparar(); };
  if (window.Malkevnia?.scene) pronto(); else addEventListener(PRE + 'ready', () => setTimeout(pronto, 0), { once: true });
}

/** Lo llama montaje.js con la API completa de las extensiones. */
export function conectar(apiCompleta) {
  api = apiCompleta || api;
  enganchar();
  if (activa && !activa.terminada) {      // se embarcó antes de que llegara la extensión: la capa aún no sabe que hay una cinemática
    if (api.modos?.actual !== 'intro') intenta(() => api.setMode?.('intro', 'intro'));
    pararNave();
  }
}
/** Ver la cinemática desde cualquier sitio de la nave (menú de pausa, consola…). */
export function ver() { return reproducir({ aterrizar: false }); }
export function enCurso() { return !!activa; }
/** ¿Va a salir en cuanto se embarque? Entonces la nave deja para su primer segundo, que es negro, lo que alargaría la carga (unificada/paneles.js). */
export function saldra() { return !activa && !!prep && !prep.fallo && toca(); }
export function dispose() { removeEventListener(PRE + 'start', alEmbarcar); if (!activa) descartar(); api = null; }

enganchar();

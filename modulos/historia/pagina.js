// pagina.js · La historia en su propia página: la portada, la partida guardada, la calidad y los ajustes. En la nave, de esto se encarga montaje.js.
//   ?prueba=1 deja el tiempo parado para los robots · ?calidad=bajo|medio|alto|ultra
import { crearHistoria, pideLuz } from './historia/historia.js';
import { abrirPartida, ORDEN } from './historia/partida.js';
import { CAPITULOS, de } from './capitulos/indice.js';
import { NIVELES } from './motor/motor.js';
import { adelantaTelar } from './motor/telar.js';
import { acompasar } from './motor/compas.js';

const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), prueba = q.has('prueba'), CLAVE = 'malkevnia.historia.v1', AJ = 'malkevnia.historia.ajustes', NIV = ['bajo', 'medio', 'alto', 'ultra'], NOMBRE = { bajo: 'Baja', medio: 'Media', alto: 'Alta', ultra: 'Máxima' };
const portada = $('portada'), caja = $('caja'), entra = $('entra'), nueva = $('nueva'), tactil = matchMedia('(pointer:coarse)').matches, listos = CAPITULOS.filter(c => c.listo).length;
const lee = () => { try { return JSON.parse(localStorage.getItem(AJ)) || {}; } catch { return {}; } }, guarda = o => { ajustes = { ...ajustes, ...o }; try { localStorage.setItem(AJ, JSON.stringify(ajustes)); } catch { /* vale para esta visita */ } };
let ajustes = lee(), H = null, dentro = false, audio = null, sello = 0;
{ const c = acompasar(window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)); window.requestAnimationFrame = c.pedir; window.cancelAnimationFrame = c.cancelar; }   // en una pantalla de 240 Hz o más, unos 120 fotogramas por segundo y siempre al mismo paso, como en la nave (allí lo hace ella)

/** Qué calidad le va a este aparato, por el nombre de su tarjeta. El motor baja luego la resolución si aun así no llega. */
function mide() {
  const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (!g) return null; const d = g.getExtension('WEBGL_debug_renderer_info'), t = String((d && g.getParameter(d.UNMASKED_RENDERER_WEBGL)) || g.getParameter(g.RENDERER) || ''); g.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(t)) return 'bajo'; if (tactil) return /apple gpu|adreno \(tm\) (7[3-9]|8)|mali-g7[1-9]|immortalis|xclipse/i.test(t) ? 'medio' : 'bajo'; if (/rtx|radeon rx [6-9]\d{3}|arc.{0,6}[ab]\d{3}|apple m\d/i.test(t)) return 'ultra'; if (/gtx|radeon (rx|pro)|quadro|apple/i.test(t)) return 'alto'; if (/intel|uhd|iris|vega|radeon.{0,8}graphics|mali|adreno/i.test(t)) return 'medio'; return 'alto';
}
const propia = mide(), calidad = () => NIV.includes(q.get('calidad')) ? q.get('calidad') : NIV.includes(ajustes.calidad) ? ajustes.calidad : propia || 'alto';

// ——— portada ———
const P = abrirPartida({ clave: CLAVE }); P.cierra(); $('luces').innerHTML = ORDEN.map(() => '<li></li>').join('');
function pinta() {
  const p = H?.P || P, n = p.hechos.length, d = p.d; [...$('luces').children].forEach((li, i) => li.classList.toggle('si', i < n)); const act = d.actual && de(d.actual);
  $('van').hidden = !d.empezada; $('van').textContent = d.final ? 'Las trece contestan cuando las llamas.' : act?.n < 14 ? `Te espera el capítulo ${act.n}, «${act.titulo}».` : act ? 'Te esperan en el hangar.' : n === 13 ? 'Las has encontrado a las trece. Te esperan en el cuarto de escucha.' : n ? `Llevas ${n} de trece.` : 'Aún no has encontrado ninguna.';
  entra.textContent = d.empezada ? 'Continuar' : 'Empezar'; entra.disabled = false; nueva.hidden = !d.empezada; nueva.textContent = 'Empezar de nuevo'; nueva.dataset.k = '';
}
$('mandos').innerHTML = (tactil ? [['Izquierda', 'andar'], ['Derecha', 'mirar'], ['Usar', 'lo que tengas delante']] : [['W A S D', 'andar'], ['Ratón', 'mirar'], ['E', 'usar'], ['F', 'linterna'], ['Esc', 'pausa']]).map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join('');
$('nota').textContent = listos < 13 ? `Versión de prueba: ya se juegan ${{ 1: 'el capítulo 1', 2: 'los capítulos 1 y 2' }[listos] || `${listos} capítulos`} de trece. Los demás irán llegando a este enlace. Lo que lleves hecho se guarda en este navegador.` : 'Lo que lleves hecho se queda guardado en este navegador.';

// ——— entrar y salir ———
function crea() {
  H?.dispose(); caja.innerHTML = '<canvas tabindex="0" aria-label="La historia, en 3D"></canvas>'; const l = caja.firstChild, AC = window.AudioContext || window.webkitAudioContext, mio = ++sello;
  H = window.H = crearHistoria({ lienzo: l, contenedor: caja, calidad: calidad(), clave: CLAVE, prueba, audio: { crear: () => audio ||= new AC({ latencyHint: 'playback' }) }, salir: sale, textoSalir: 'Ir a la portada', alCambiarAjuste: guarda, alPausar: si => { if (!si && pideCambio) setTimeout(rehace); } }); const { M } = H; M.ponAjustes(ajustes);
  M.ajustes = [['Calidad', () => NOMBRE[calidad()], () => { guarda({ calidad: NIV[(NIV.indexOf(calidad()) + 1) % 4] }); pideCambio = calidad() !== M.calidad; }]];
  M.on('lento', () => { if (!ajustes.avisado && calidad() !== 'bajo') { guarda({ avisado: true }); M.hud.aviso('Si va a tirones, en la pausa puedes bajar la calidad.'); } });
  // el móvil quita el 3D cuando le parece, también con la portada delante: lo de antes se tira entero y al volver a entrar se monta otro
  const este = H; l.addEventListener('webglcontextlost', e => { e.preventDefault(); if (mio !== sello || H !== este) return; const estaba = dentro; if (estaba) sale(); H = null; try { P.pon(JSON.stringify(este.P.d)); este.dispose(); } catch { /* ya no hay nada que soltar */ } if (estaba) { pinta(); window.avisaPortada('La tarjeta gráfica se ha reiniciado. Todo está guardado: vuelve a entrar cuando quieras.'); } });
}
let pideCambio = false;
/** Con otra calidad hay que montar el sitio de nuevo: se vuelve al último paso dado, sin pasar por la portada. */
function rehace() { if (!dentro || !pideCambio) return; pideCambio = false; const cap = H.donde === 'sitio' ? H.cap.id : null; H.P.guarda(true); crea(); H.M.sonido.despierta(); H.start(); window.abierto = H.abre({ cap }); }
async function abre() {
  if (dentro) return; dentro = true; window.avisaPortada(''); entra.disabled = true; try { if (!H || pideCambio) { pideCambio = false; crea(); } } catch (e) { console.error('[historia]', e); dentro = false; window.avisaPortada('No se ha podido encender el 3D. Mira que el navegador tenga activada la aceleración por hardware.'); entra.disabled = false; return; }
  const { M } = H; M.sonido.despierta(); caja.classList.add('on'); portada.classList.add('fuera'); setTimeout(() => { if (dentro) portada.hidden = true; }, 750); caja.firstChild.focus({ preventScroll: true }); if (!tactil && !prueba) M.pideRaton?.(); if (!prueba) H.start(); window.abierto = H.abre();
}
function sale() { if (!dentro) return; dentro = false; H.P.guarda(true); H.stop(); audio?.suspend?.().catch(() => {}); if (document.pointerLockElement) document.exitPointerLock(); portada.hidden = false; void portada.offsetWidth; portada.classList.remove('fuera'); setTimeout(() => { if (!dentro) caja.classList.remove('on'); }, 750); pinta(); entra.focus({ preventScroll: true }); }
entra.addEventListener('click', abre);
// empezar de nuevo pide un segundo toque en el mismo botón: sin ventanas y sin borrar nada por error
nueva.addEventListener('click', () => { if (!nueva.dataset.k) { nueva.dataset.k = 1; nueva.textContent = 'Se borra lo hecho. ¿Seguro?'; setTimeout(() => { if (nueva.dataset.k) { nueva.dataset.k = ''; nueva.textContent = 'Empezar de nuevo'; } }, 5000); return; } nueva.dataset.k = ''; (H?.P || P).borra(); P.borra(); pinta(); abre(); });
window.portadaLista = true; if (propia) pinta(); else { entra.textContent = 'No se puede abrir'; window.avisaPortada('Este navegador no da permiso para dibujar en 3D. Prueba con otro, o activa la aceleración por hardware en sus ajustes.'); }
// lo del principio, adelantado mientras se lee la portada
const adelanta = () => { if (!H) adelantaTelar(NIVELES[calidad()].detalle); import('./historia/cuarto.js').catch(() => {}); pideLuz(new URL('./sitios/cuarto.luz.json', import.meta.url).href); }; if (propia) (window.requestIdleCallback || setTimeout)(adelanta);

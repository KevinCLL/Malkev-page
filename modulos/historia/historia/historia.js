// historia.js · Lleva la historia entera: el cuarto de escucha, el viaje, el sitio de cada capítulo y la vuelta. La usan igual la página suelta y la nave.
//   const H = crearHistoria({ lienzo, contenedor, audio, calidad, salir });
//   await H.abre()                       al cuarto de escucha      H.abre({ cap: 'farolillo' })   directo a su sitio, sin radio ni viaje
//   H.adelanta('farolillo')              va trayendo ese capítulo y el viaje, sin abrirlos
//   H.start() · H.stop() · H.dispose() · H.M (motor) · H.P (partida) · H.C (el guion de donde se está)
import { crearMotor } from '../motor/motor.js';
import { abrirPartida } from './partida.js';
import { crearGuion, conCapitulo } from './guion.js';
import { CAPITULOS, de } from '../capitulos/indice.js';

const LIBELULA = { id: 'libelula', nombre: 'La Libélula', color: '#cfe8ff', voz: { hz: 880, baile: 0.2, forma: 'sine', dura: 0.05, fuerza: 0.5, cada: 5 }, ritmo: 60 };
const modulos = new Map(), luces = new Map();
/** El fichero de luz de un sitio, pedido una sola vez. Si falta, se hornea una rápida. */
export const pideLuz = u => { if (!u) return Promise.resolve(null); if (typeof u === 'function') return Promise.resolve(u()).then(m => m?.default ?? m); let p = luces.get(u); if (!p) luces.set(u, p = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)); return p; };
/** El módulo de un capítulo. Si no está hecho todavía, null. */
export async function cargaCapitulo(id) { let m = modulos.get(id); if (!m) modulos.set(id, m = de(id).carga().then(x => x.capitulo).catch(e => { modulos.delete(id); console.warn(`[historia] «${id}» no se ha podido abrir:`, e.message); return null; })); return m; }

export function crearHistoria({ salir = () => {}, almacen = null, clave, textoSalir = 'Salir al pasillo', ...op }) {
  const P = abrirPartida({ almacen, clave }), M = crearMotor({ ...op, salir: () => H.sal() }), H = { M, P, C: null, donde: null, cap: null, get scene() { return M.escena; }, get camera() { return M.camara; }, get renderer() { return M.renderer; } };
  let turno = 0, cortina = null, andando = false, recado = '';
  const { hud } = M;

  /** Trae un sitio con lo que el capítulo pone en él, detrás de su cortina `c`. */
  async function trae(t, c, { modulo, cap, luz = null, preparar, estado = {}, entrada = null }) {
    let cosas = {}; const [mod, l] = await Promise.all([typeof modulo === 'function' ? modulo() : modulo, pideLuz(luz)]); if (t !== turno) return null;
    const sitio = await M.ir({ modulo: cap ? conCapitulo(mod, cap, x => { cosas = x; }, preparar) : mod, luz: l, estado, guardar: () => P.guarda(), entrada, mostrar: false, progreso: (k, x) => c.pon(k, x) }); if (!sitio || t !== turno) return null; return { sitio, cosas };
  }
  /** Va trayendo un sitio mientras se hace otra cosa: su fichero, su luz y, si el módulo tiene `adelanta({ calidad })`, las cuentas largas que se pueden hacer ya. */
  const prepara = s => { pideLuz(s.luz); Promise.resolve(s.sitio()).then(m => m?.adelanta?.({ calidad: M.calidad })).catch(() => {}); };
  /** El viaje es el mismo para todos los capítulos: su fichero y su luz se traen una vez. Si no llegan, se va sin viaje. */
  let viaja = null; const traeViaje = () => viaja ||= import('../sitios/viaje.js').then(async v => { await pideLuz(v.luz); return v; }).catch(() => (viaja = null));
  /** Va trayendo lo que hará falta para ir a un capítulo en cuanto se sabe que se va a ir: así la Libélula se abre sin esperar a nadie. */
  H.adelanta = async id => { const cap = await cargaCapitulo(id); if (cap?.viaje) await traeViaje(); };
  const quita = c => { c.quita(); if (cortina === c) cortina = null; };
  /** Cambia de sitio: apaga, carga con su cortina y deja el guion preparado. El telón lo levanta el guion (`C.muestra`). */
  async function monta({ cap, nombre, sub = '', carga = nombre, presentes = [], medio = 'por la radio', rapido = false, donde = null, alCambiar = null, ...que }) {
    const t = ++turno; H.C?.muere(); H.C = null; M.alSalir = null; M.atado = false; await M.velo(1, M.sitio && !cortina ? 0.5 : 0); if (t !== turno) return null; M.linterna(false, true); cortina?.quita(); const c = cortina = hud.cortina(carga); hud.lugar('', '', 0);
    const r = await trae(t, c, { cap, ...que }).catch(e => { if (t === turno) throw e; console.warn('[historia]', e); return null; }); if (!r) return null; M.velo(1, 0);
    const C = H.C = crearGuion({ M, ...r, cap: cap || { id: 'farolillo', titulo: '' }, partida: P, medio, presentes, donde, alCambiar, async alMostrar() { quita(c); await M.espera(0.25); M.velo(0, rapido ? 0.6 : 1.3); if (nombre) hud.lugar(nombre, sub, 4200); if (recado) hud.aviso(recado); recado = ''; await M.espera(0.7); } }); C.H = H; return C;
  }
  /** La luz de un capítulo, una vez puesta, ya no hace falta en texto: si se vuelve, el navegador la tiene a mano. */
  const sueltaLuz = u => { if (typeof u === 'string') luces.delete(u); };
  const rotulo = cap => cap.rotulo || `Capítulo ${cap.n}. ${cap.titulo}`;
  const falla = e => { console.error('[historia]', e); hud.aviso('Algo no ha salido como en el guion. Lo hecho está guardado.'); H.fallo = e; };

  /** Del cuarto a un capítulo. Si su sitio no llega a abrirse, nadie se queda mirando la pantalla de carga: se vuelve al cuarto y se dice. */
  H.va = id => H.capitulo(id).catch(e => { console.error('[historia]', e); H.fallo = e; recado = 'No se ha podido llegar. Prueba otra vez y, si sigue igual, recarga la página.'; return H.cuarto(); });

  /** El sitio de un capítulo, tal como se dejó. */
  H.capitulo = async (id, { viaje = true } = {}) => {
    const cap = await cargaCapitulo(id); if (!cap) return hud.aviso('Esa señal llega demasiado débil. Prueba otro día.'); if (!P.fin(id)) { P.d.actual = id; P.guarda(); } H.cap = cap;
    // un capítulo puede tener varios sitios: `sitios: { uno: { sitio, luz, preparar }, … }`; se empieza por el primero y se retoma en el último pisado, salvo si ya está acabado; `donde`, en cada uno, es lo que se lee bajo su nombre si se retoma ahí
    const yo = P.cap(id), todos = cap.sitios || { '': cap }, uno = Object.keys(todos)[0], donde = todos[yo.donde] && !P.fin(id) ? yo.donde : uno, ahi = todos[donde], trozo = (k, s) => ({ modulo: s.sitio, luz: s.luz, preparar: s.preparar || cap.preparar, estado: cap.sitios ? yo.sitio[k] ||= {} : yo.sitio });
    const alCambiar = async (k, { velo, seg, solo }) => { const s = todos[k]; if (!s) throw new Error(`«${id}» no tiene ningún sitio «${k}»`); if (solo) { prepara(s); return null; } const t = ++turno, c = cortina = hud.cortina('', { color: velo, entra: seg }); M.atado = true; await c.cubre; if (t !== turno) return null; const r = await trae(t, c, { cap, ...trozo(k, s) }); sueltaLuz(s.luz); if (!r) return null; M.atado = false; M.velo(0, 0); return { ...r, async alMostrar() { quita(c); if (s.nombre) hud.lugar(s.nombre, '', 4200); await M.espera(0.7); } }; };
    if (viaje && cap.viaje) { const v = await traeViaje(); prepara(ahi); if (v) { H.donde = 'viaje'; M.subtitulo = rotulo(cap); const C = await monta({ modulo: v.viajeA(cap), cap: v.capituloDe(cap), nombre: '', carga: 'La Libélula', luz: v.luz, rapido: true }); if (!C) return; try { await v.vuela(C, cap); } catch (e) { falla(e); } if (H.C !== C) return; } }
    H.donde = 'sitio'; const m = cap.mundo || {}, C = await monta({ cap, nombre: '', carga: m.nombre || cap.titulo, donde, alCambiar, ...trozo(donde, ahi) }); sueltaLuz(ahi.luz); if (!C) return; M.subtitulo = rotulo(cap); M.alSalir = () => H.sal();
    const entra = C.muestra; let dicho = false; C.muestra = async en => { const p = entra(en); if (!dicho) hud.lugar(C.sitio.ficha.nombre, (donde === uno ? m.donde : ahi.donde) || '', 4800); dicho = true; return p; };
    try { const antes = P.fin(id); await cap.jugar(C); if (!antes) { P.termina(id); M.emite('historia', { evento: 'capitulo', id }); } await C.muestra(); if (antes) { if (hud.rumboE.hidden && id !== 'casa') C.rumbo('Vuelve a la Libélula cuando quieras.'); await cap.visita?.(C); } } catch (e) { if (!M.sitio) throw e; falla(e); C.muestra(); }
  };
  /** El cuarto de escucha. `de`: el capítulo del que se vuelve. */
  H.cuarto = async ({ de: viene = null } = {}) => { const m = await import('./cuarto.js'); H.cap = null; H.donde = 'cuarto'; M.subtitulo = 'Detrás del panel 14'; await m.abreCuarto(H, { monta, cargaCapitulo, viene }).catch(e => { falla(e); if (andando && cortina) salir({ fallo: true }); }); };
  /** Irse de donde se está: del sitio, al cuarto; del cuarto, fuera de la historia. */
  H.sal = async (sinPreguntar = false) => {
    if (H.donde === 'viaje') { if (sinPreguntar) H.cuarto({ de: H.cap.id }); return; } if (H.donde !== 'sitio') { P.guarda(true); H.C?.muere(); return salir(); } const id = H.cap.id, C = H.C;
    if (!P.fin(id) && !sinPreguntar) { M.enCharla = true; const r = await hud.decir(LIBELULA, '¿Volver a la nave? Aquí se queda todo como está.', { opciones: ['Volver a la nave', 'Quedarse un rato más'] }); if (H.C !== C) return; M.enCharla = false; if (r) return; } H.cuarto({ de: id });
  };
  M.textoSalir = () => ({ cuarto: textoSalir, viaje: 'Dar media vuelta' })[H.donde] || 'Volver a la nave'; M.alAbandonar = () => { if (H.donde === 'sitio' || H.donde === 'viaje') H.sal(true); else if (H.donde === 'cuarto') H.sal(); };
  H.abre = async ({ cap = null, viaje = false } = {}) => { if (cap) return H.capitulo(cap, { viaje }); return H.cuarto(); };
  H.start = () => { andando = true; M.start(); }; H.stop = M.stop; H.capitulos = CAPITULOS; H.monta = monta; H.dispose = () => { turno++; H.C?.muere(); P.cierra(); M.dispose(); }; return H;
}

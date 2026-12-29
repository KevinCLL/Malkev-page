// historia.js · Lleva la historia entera: el cuarto de escucha, el viaje, el sitio de cada capítulo y la vuelta. La usan igual la página suelta y la nave.
//   const H = crearHistoria({ lienzo, contenedor, audio, calidad, salir });
//   await H.abre()                       al cuarto de escucha      H.abre({ cap: 'farolillo' })   directo a su sitio, sin radio ni viaje
//   H.start() · H.stop() · H.dispose() · H.M (motor) · H.P (partida) · H.C (el guion de donde se está)
import { crearMotor } from '../motor/motor.js';
import { abrirPartida } from './partida.js';
import { crearGuion, conCapitulo } from './guion.js';
import { CAPITULOS, de } from '../capitulos/indice.js';

const LIBELULA = { id: 'libelula', nombre: 'La Libélula', color: '#cfe8ff', voz: { hz: 880, baile: 0.2, forma: 'sine', dura: 0.05, fuerza: 0.5, cada: 5 }, ritmo: 60 };
const modulos = new Map(), luces = new Map();
/** El fichero de luz de un sitio, pedido una sola vez. Si falta, se hornea una rápida. */
const pideLuz = u => { if (!u) return Promise.resolve(null); if (typeof u === 'function') return Promise.resolve(u()).then(m => m?.default ?? m); let p = luces.get(u); if (!p) luces.set(u, p = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)); return p; };
/** El módulo de un capítulo. Si no está hecho todavía, null. */
export async function cargaCapitulo(id) { let m = modulos.get(id); if (!m) modulos.set(id, m = de(id).carga().then(x => x.capitulo).catch(e => { modulos.delete(id); console.warn(`[historia] «${id}» no se ha podido abrir:`, e.message); return null; })); return m; }

export function crearHistoria({ salir = () => {}, almacen = null, clave, ...op }) {
  const P = abrirPartida({ almacen, clave }), M = crearMotor({ ...op, salir: () => H.sal() }), H = { M, P, C: null, donde: null, cap: null, get scene() { return M.escena; }, get camera() { return M.camara; }, get renderer() { return M.renderer; } };
  let turno = 0, cortina = null;
  const { hud } = M;

  /** Cambia de sitio: apaga, carga con su cortina y deja el guion preparado. El telón lo levanta el guion (`C.muestra`). */
  async function monta({ modulo, cap, luz = null, nombre, sub = '', carga = nombre, presentes = [], medio = 'por la radio', estado = {}, entrada = null, rapido = false }) {
    const t = ++turno; H.C?.muere(); H.C = null; M.alSalir = null; await M.velo(1, M.sitio ? 0.5 : 0); if (t !== turno) return null; cortina?.quita(); const c = cortina = hud.cortina(carga); hud.lugar('', '', 0);
    let cosas = {}; const [mod, l] = await Promise.all([typeof modulo === 'function' ? modulo() : modulo, pideLuz(luz)]); if (t !== turno) return null;
    const sitio = await M.ir({ modulo: cap ? conCapitulo(mod, cap, x => { cosas = x; }) : mod, luz: l, estado, guardar: () => P.guarda(), entrada, mostrar: false, progreso: (k, x) => c.pon(k, x) }); if (!sitio || t !== turno) return null; M.velo(1, 0);
    const C = H.C = crearGuion({ M, sitio, cap: cap || { id: 'farolillo', titulo: '' }, partida: P, cosas, medio, presentes, async alMostrar() { c.quita(); if (cortina === c) cortina = null; await M.espera(0.25); M.velo(0, rapido ? 0.6 : 1.3); if (nombre) hud.lugar(nombre, sub, 4200); await M.espera(0.7); } }); C.H = H; return C;
  }
  const falla = e => { console.error('[historia]', e); hud.aviso('Algo no ha salido como en el guion. Lo hecho está guardado.'); H.fallo = e; };

  /** El sitio de un capítulo, tal como se dejó. */
  H.capitulo = async (id, { viaje = true } = {}) => {
    const cap = await cargaCapitulo(id); if (!cap) return hud.aviso('Esa señal llega demasiado débil. Prueba otro día.'); P.d.actual = id; P.guarda(); H.cap = cap;
    if (viaje && cap.viaje) { const v = await import('../sitios/viaje.js').catch(() => null); pideLuz(cap.luz); cap.sitio(); if (v) { H.donde = 'viaje'; const C = await monta({ modulo: v.viajeA(cap), cap: v.capituloDe(cap), nombre: '', carga: 'La Libélula', luz: v.luz, rapido: true }); if (!C) return; try { await v.vuela(C, cap); } catch (e) { falla(e); } if (H.C !== C) return; } }
    H.donde = 'sitio'; const m = cap.mundo || {}, C = await monta({ modulo: cap.sitio, cap, luz: cap.luz, nombre: '', carga: m.nombre || cap.titulo, estado: P.cap(id).sitio }); if (!C) return; M.subtitulo = `Capítulo ${cap.n}. ${cap.titulo}`; M.alSalir = () => H.sal();
    const entra = C.muestra; C.muestra = async en => { const p = entra(en); hud.lugar(C.sitio.ficha.nombre, m.donde || '', 4800); return p; };
    try { const antes = P.fin(id); await cap.jugar(C); if (!antes) { P.termina(id); M.emite('historia', { evento: 'capitulo', id }); } await C.muestra(); if (antes && cap.visita) await cap.visita(C); } catch (e) { falla(e); C.muestra(); }
  };
  /** El cuarto de escucha. `de`: el capítulo del que se vuelve. */
  H.cuarto = async ({ de: viene = null } = {}) => { const m = await import('./cuarto.js'); H.cap = null; H.donde = 'cuarto'; M.subtitulo = 'El cuarto de escucha'; await m.abreCuarto(H, { monta, cargaCapitulo, viene }).catch(falla); };
  /** Irse de donde se está: del sitio, al cuarto; del cuarto, fuera de la historia. */
  H.sal = async (sinPreguntar = false) => {
    if (H.donde === 'viaje') return; if (H.donde !== 'sitio') { P.guarda(true); H.C?.muere(); return salir(); } const id = H.cap.id, C = H.C;
    if (!P.fin(id) && !sinPreguntar) { M.enCharla = true; const r = await hud.decir(LIBELULA, '¿Volver a la nave? Aquí se queda todo como está.', { opciones: ['Volver a la nave', 'Quedarse un rato más'] }); if (H.C !== C) return; M.enCharla = false; if (r) return; } H.cuarto({ de: id });
  };
  M.alAbandonar = () => { if (H.donde === 'sitio') H.sal(true); else if (H.donde === 'cuarto') H.sal(); };
  H.abre = async ({ cap = null, viaje = false } = {}) => { if (cap) return H.capitulo(cap, { viaje }); return H.cuarto(); };
  H.start = M.start; H.stop = M.stop; H.capitulos = CAPITULOS; H.monta = monta; H.dispose = () => { turno++; H.C?.muere(); P.cierra(); M.dispose(); }; return H;
}

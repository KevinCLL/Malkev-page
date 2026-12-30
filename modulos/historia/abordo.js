// abordo.js · Abre la historia encima de la nave y la cierra. Lo pide montaje.js al ir al panel: hasta entonces no se baja ni esto ni lo que importa.
//   abordar({ M, canvas, contenedor, salir, calidad, carga, alSalir }) → { start, stop, dispose, scene, camera, renderer, rendimientoPropio, historia }
import { crearHistoria } from './historia/historia.js';
import * as RP from '../rendimiento/rendimiento.js';

const AJUSTES = 'malkevnia.historia.ajustes', NIVEL = { alta: 'alto', media: 'medio', baja: 'bajo' };
const lee = () => { try { return JSON.parse(localStorage.getItem(AJUSTES)) || {}; } catch { return {}; } };
const guarda = o => { try { localStorage.setItem(AJUSTES, JSON.stringify({ ...lee(), ...o })); } catch { /* vale para esta visita */ } };
/** La calidad que lleva la nave. Con la nave en «ultra», la historia también. */
const nivel = c => { let u = false; try { u = /^ultra/i.test(RP.ajustes?.()?.nombre || RP.ajustes?.()?.preset || ''); } catch { /* sin gestor de rendimiento */ } return u ? 'ultra' : NIVEL[c] || 'alto'; };

export async function abordar({ M, canvas, contenedor, salir, calidad, carga = null, alSalir }) {
  const tactil = !!(M.TOUCH ?? matchMedia('(pointer:coarse)').matches), boton = document.getElementById('sound'), quitar = []; let H = null, cerrada = false, corre = 0;

  const fueraCarga = ms => carga?.hide({ duracion: ms });
  /** Chrome a veces sigue sujetando un letrero ya quitado, y desde él se llega a la historia: sin su guion, el último sitio entero (28 MB) no se queda detrás. */
  const suelta = () => { H.dispose(); H.C = null; };

  // ——— el sonido es el de la nave: un solo interruptor, y sale por su bus ———
  const audio = { crear: () => { const ctx = M.audio?.context?.(); return ctx ? { ctx, salida: M.audio.bus('efectos') } : null; } };
  /** Encendido desde dentro cuando la nave aún no había sonado nunca, su sonido tarda un poco en nacer; y el pasillo tiene que callarse. */
  const alSonar = () => { for (const ms of [0, 250, 900, 2500]) setTimeout(() => { if (cerrada || !M.audio?.on) return; H.M.sonido.despierta(); if (window.AudioNave?.getState?.().room !== 'historia') M.audio.ambiente?.('historia'); }, ms); };
  const alCambiarAjuste = o => { const { sonido, ...resto } = o; guarda(resto); if (M.audio && boton && sonido !== M.audio.on) { boton.click(); alSonar(); } };

  /** Se sale; y si es porque el cuarto no se ha podido volver a abrir, se dice. */
  const fuera = q => { if (q?.fallo) M.hud?.toast?.('El cuarto de escucha no se ha podido abrir. Lo hecho está guardado.', { ms: 6000 }); salir(); };
  try { H = crearHistoria({ lienzo: canvas, contenedor, calidad: nivel(calidad), tactil, audio, salir: fuera, alCambiarAjuste, textoSalir: 'Salir al pasillo' }); } catch (e) { fueraCarga(0); throw e; }
  const E = H.M; E.ponAjustes({ ...lee(), ...(M.audio ? { sonido: !!M.audio.on } : {}) }); E.sonido.despierta();
  // el motor ya baja la resolución por su cuenta. Si ni así llega, se dice una vez: la calidad es la de la nave, y se cambia en su pausa
  E.on('lento', () => { if (E.calidad === 'bajo' || lee().avisado) return; guarda({ avisado: true }); E.hud.aviso('Si va a tirones, al volver a la nave puedes bajar la calidad en la pausa.'); });
  quitar.push(M.audio?.onChange?.(si => { if (!cerrada) { E.sonido.calla(!si); if (si) alSonar(); } }));
  canvas.tabIndex = 0; canvas.setAttribute('aria-label', 'La historia, en 3D'); canvas.style.outline = 'none'; canvas.focus({ preventScroll: true });

  // El ratón, ya: la E que ha abierto el panel todavía cuenta como permiso. Si no lo dan (el visor de claude.ai), se arrastra para mirar, y se vuelve a pedir al hacer clic.
  if (!tactil) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* sin él */ }
  const sinRaton = () => queueMicrotask(() => { if (!cerrada && !corre) E.mandos.sinCandado = false; }); document.addEventListener('pointerlockerror', sinRaton); quitar.push(() => document.removeEventListener('pointerlockerror', sinRaton));

  // La primera carga la cuenta la pantalla de la nave; el telón de la historia se queda debajo, sin letras. Los siguientes, ya dentro, son suyos.
  const cortina = E.hud.cortina; E.hud.cortina = function (...a) { const c = cortina.apply(this, a), pon = c.pon; if (!corre) { c.pon = (k, t) => { pon(k, t); carga?.setProgress(k, t ? `${t.replace(/…$/, '')}…` : undefined); }; const e = E.hud.cort; if (e) for (const h of e.children) h.style.visibility = 'hidden'; } return c; };

  // Se carga todo con el reloj parado, y se abre cuando la nave ya está en negro
  const lista = new Promise(r => { const off = E.on('sitio', e => { if (e.evento === 'entrar') { off(); r(); } }); });
  try { await Promise.race([lista, H.abre().then(() => { throw H.fallo || new Error('la historia no ha llegado a abrirse'); })]); }
  catch (e) { cerrada = true; fueraCarga(0); for (const q of quitar) q?.(); try { suelta(); } catch { /* a medio hacer */ } throw e; }
  E.hud.cortina = cortina;

  // Si la tarjeta gráfica se reinicia, a la nave: lo hecho está guardado
  const alPerderse = e => { e.preventDefault(); if (cerrada) return; M.hud?.toast?.('La tarjeta gráfica se ha reiniciado. Lo que llevabas hecho está guardado.', { ms: 6000 }); salir(); }; canvas.addEventListener('webglcontextlost', alPerderse); quitar.push(() => canvas.removeEventListener('webglcontextlost', alPerderse));

  /** El ratón se suelta del todo antes de devolver la nave: si el aviso le llega después, cree que se lo han quitado a ella y saca su pausa. */
  const sueltaRaton = async () => { for (let i = 0; i < 14; i++) { if (document.pointerLockElement === canvas) { const p = new Promise(r => { document.addEventListener('pointerlockchange', r, { once: true }); setTimeout(r, 400); }); E.mandos.sueltaCandado(); if (document.pointerLockElement === canvas) document.exitPointerLock?.(); await p; } else if (E.mandos.pidiendo) await new Promise(r => setTimeout(r, 60)); else return; } };

  let tope = 0; const arranca = () => { if (corre || cerrada) return; corre = 1; clearTimeout(tope); removeEventListener('malkevnia:cortina', arranca); H.start(); fueraCarga(650); };
  const alIrse = e => { if (e.detail?.mode === 'nave') fueraCarga(300); }; addEventListener('malkevnia:mode', alIrse); quitar.push(() => removeEventListener('malkevnia:mode', alIrse), () => removeEventListener('malkevnia:cortina', arranca));

  return {
    historia: H, rendimientoPropio: true, get scene() { return H.scene; }, get camera() { return H.camera; }, get renderer() { return H.renderer; },
    start() { addEventListener('malkevnia:cortina', arranca); tope = setTimeout(arranca, 1600); },
    stop() { H.P.guarda(true); H.stop(); },
    async dispose() { if (cerrada) return; cerrada = true; clearTimeout(tope); if (!tactil) await sueltaRaton(); for (const q of quitar) q?.(); fueraCarga(300); suelta(); alSalir?.(); },
  };
}

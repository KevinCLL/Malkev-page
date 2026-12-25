// montaje.js · pone el camarote del capitán en La Malkevnia (extensión de la capa unificada; ver CONTRATO.md).
// También vale en la nave suelta:  window.MALKEVNIA_EXTRA = ['./modulos/camarote/montaje.js']  antes de cargarla.
//
// - Primero se construye el camarote entero fuera de la escena y solo entonces sustituye a la cama provisional
//   de la sala: si algo falla, la nave se queda como estaba.
// - No añade luces: la suya va horneada en los vértices (los materiales llevan userData.ilumIgnorar para que la capa
//   de iluminación no los vuelva a alumbrar). La lámpara de techo de la sala baja con M.atenuar().
// - Se usa lo que hay bajo la mirilla: una sola interacción de la nave que viaja con el jugador y cambia de rótulo.
// - Mientras el capitán duerme, lee o usa la terminal, `player.seated` es true y el jugador acompaña a la cámara.
import { init, adelantar, traerLuz } from './camarote.js';

// Texturas, luz y letras se piden en cuanto se lee este fichero, sin esperar a que le toque montarse. En la nave conviene pedirlo todavía antes,
// en cuanto se sabe la calidad (unificada/capa.js): es la misma llamada, y la segunda no hace nada
adelantar({ calidad: window.Malkevnia?.calidad?.() });

const SALA = 'camarote', EVENTOS = new Set(['sleep', 'item', 'teleport', 'command', 'course']);
const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export default async function montar(X) {
  // la nave suelta pasa su contexto interno; la capa unificada, la API pública con ese contexto detrás
  const nave = window.Malkevnia, M = X?.registerModule ? X : nave && new Proxy(nave, { get: (t, k) => (k in t ? t[k] : X?.[k]), has: (t, k) => k in t || (!!X && k in X) });
  if (!M?.registerModule) throw new Error('camarote: la nave no tiene registerModule');
  const sala = M.rooms?.[SALA]; if (!sala) throw new Error('camarote: esta nave no tiene esa sala');
  const { THREE, player } = M, soltar = [];
  const oir = (ev, f, op) => { addEventListener(ev, f, op); soltar.push(() => removeEventListener(ev, f, op)); };

  // A la vez: la terminal del escritorio, que es el ordenador de a bordo (sin él, la pantalla se queda en reposo), y la luz de la sala
  // ya calculada, si la nave la trae (unificada/horno.js). Sin ella no pasa nada: se calcula aquí, y tarda más.
  const calidad = M.calidad?.() || (M.TOUCH ? 'media' : 'alta');
  const [ordenador] = await Promise.all([
    Promise.all([import('../ordenador-abordo/ordenador-abordo.js'), import('../ordenador-abordo/datos-malkevnia.js')])
      .then(([O, d]) => ({ init: O.init, ROOMS: O.ROOMS, datos: d.default || d })).catch(e => { console.warn('camarote: sin terminal', e); return null; }),
    traerLuz(calidad),
  ]);

  /* ---------- lámpara de techo de la sala ---------- */
  let puesto = false, techo = 1, restaurar = null;
  const ponerTecho = f => {
    techo = f; if (!puesto) return; restaurar?.(); restaurar = null;
    if (M.atenuar) { restaurar = M.atenuar(SALA, f, { tipo: 'techo' }); return; }
    const l = (M.luces || []).find(q => q.sala === SALA && q.tipo === 'techo'); if (!l) return;
    const i0 = l.luz.intensity, c0 = l.panel?.material?.color?.clone();
    l.luz.intensity = i0 * f; l.panel?.material?.color?.multiplyScalar(Math.max(.02, f));
    restaurar = () => { l.luz.intensity = i0; if (c0) l.panel.material.color.copy(c0); };
  };

  /* ---------- lo que estorba mientras el capitán está a otra cosa ---------- */
  const HUD = ['room', 'mini', 'help', 'cross', 'sound', 'mk-barra', 'mk-pildoras'];
  const limpiar = si => { for (const id of HUD) { const el = document.getElementById(id); if (el) el.style.visibility = si ? 'hidden' : ''; } };

  /* ---------- sueño: sin pausa encima y sin cuerpo de pie junto a la cama ---------- */
  let sonando = false;
  const alSueno = d => {
    if (d.phase === 'dream') { sonando = true; M.setModal?.(true); }        // Esc suelta el ratón: que despierte en vez de abrir la pausa
    else if (sonando) { sonando = false; M.setModal?.(false); if (raton && !document.pointerLockElement) M.lock?.(); }
    if (d.phase === 'wake') setTimeout(() => { if (cam?.ocupado) M.cuerpo?.setVisible?.(false); }, 0);
  };
  let raton = false;
  oir('pointerlockchange', () => { const l = !!document.pointerLockElement; if (raton && !l && sonando) cam?.despertar(); if (l) raton = true; else if (!sonando) raton = false; }, true);

  const raiz = Object.assign(new THREE.Group(), { name: 'camarote:raiz' });
  const cam = init(raiz, { ...sala }, {
    shell: false, camera: M.camera, renderer: M.renderer, layout: M.layout, tactil: !!M.TOUCH, calidad, ordenador,
    audio: () => {
      const ctx = M.audio?.context?.(); if (ctx) return { context: ctx, destino: M.audio.bus('efectos'), musica: M.audio.bus('musica') };
      const an = window.AudioNave?.getAnalyser?.(); return an?.context ? { context: an.context, destino: an } : null;
    },
    suspender: () => { M.suspend(); M.movil?.setEnabled?.(false); }, reanudar: () => { M.movil?.setEnabled?.(true); M.resume(); },
    irASala: id => (M.irASala || M.goRoom)?.(id),
    alRumbo: id => M.openUniverse?.(M.planetas?.porId?.(id)?.universo || (id === 'brasa-menor' ? 'brasa' : id)),
    aviso: M.hud?.toast ? (texto, op) => M.hud.toast(texto, op) : null, pildora: M.hud?.pildora ? (id, nodo) => M.hud.pildora(id, nodo) : null,
    emitir: (ev, d) => { if (!EVENTOS.has(ev)) return; if (M.bus?.emit) M.bus.emit(ev, d); else M.emit?.(ev, d); if (ev === 'sleep') alSueno(d); },
    alTecho: ponerTecho,
  });

  /* ---------- teclado, pausa y calidad ---------- */
  let pausada = false;
  oir('malkevnia:pause', e => { pausada = !!e.detail?.paused; });
  oir('malkevnia:quality', e => cam.setCalidad(e.detail?.calidad));
  // en captura: otras salas (la butaca del cine) dan por suyo a quien esté sentado
  oir('keydown', e => { if (!pausada && cam.ocupado && cam.tecla(e)) e.stopImmediatePropagation(); }, true);

  // ¿hay alguien o algo de otro módulo delante, más cerca que lo mío? (el gato dormido en la litera, por ejemplo)
  const ajeno = (mio, d) => (M.interact || window.__nave?.interact || []).some(i => {
    if (i === mio) return false; const dx = i.x - player.x, dz = i.z - player.z, l = Math.hypot(dx, dz);
    return l < i.r && l < d + .35 && (l < .5 || (dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw)) / l > .95);
  });

  let registro = null, muerto = false, ocupado = false;
  const acoplar = async () => {
    if (muerto) return;
    registro = await M.registerModule(SALA, {
      mount(ctx) {
        ctx.group.add(raiz); raiz.visible = true; for (const c of cam.colliders) ctx.addCollider(...c);
        const punto = ctx.addInteract({ x: 1e6, z: 1e6, r: 1.2, label: '', run: () => cam.interact() });
        puesto = true; ponerTecho(techo);
        ctx.onFrame((t, dt) => {
          if (!cam.ocupado && M.visibilidad?.ve && !M.visibilidad.ve(SALA)) { punto.x = 1e6; return; }
          cam.update(pausada ? 0 : dt, player);
          if (cam.ocupado !== ocupado) { ocupado = cam.ocupado; limpiar(ocupado); }
          const cuerpo = !ocupado || cam.modo === 'butaca'; if (cuerpo !== conCuerpo) { conCuerpo = cuerpo; M.cuerpo?.setVisible?.(cuerpo); }
          const mio = ocupado || (cam.objetivo && !ajeno(punto, cam.objetivo.distancia));
          punto.x = mio ? player.x : 1e6; punto.z = mio ? player.z : 1e6; if (mio) punto.label = esc(cam.etiqueta || 'Volver');
        });
      },
      unmount() { puesto = false; restaurar?.(); restaurar = null; raiz.removeFromParent(); },
    }, { replace: true });
    M.visibilidad?.actualizar?.();
  };
  let conCuerpo = true;

  // En un equipo muy lento la sala sigue construyéndose por detrás y entra cuando esté: la nave no espera por ella
  const puesta = cam.listo.then(acoplar);
  // Los sombreadores se piden en cuanto la sala está levantada, sin esperar a los papeles: hasta que acaba el último de la nave no se embarca
  cam.armada.then(() => { if (muerto || puesto || !M.adelanto?.alMontar) return; raiz.visible = false; raiz.userData.module = true; M.scene.add(raiz); M.adelanto.alMontar(SALA); });
  try { await Promise.race([puesta, new Promise(r => setTimeout(r, 12000))]); } catch (e) { cam.dispose(); raiz.removeFromParent(); soltar.forEach(f => f()); throw e; }
  puesta.catch(e => console.warn('camarote', e));

  return {
    camarote: cam, dormir: id => cam.dormir(id),
    dispose() { if (muerto) return; muerto = true; cam.dispose(); raiz.removeFromParent(); limpiar(false); soltar.splice(0).forEach(f => f()); registro?.unmount(); M.cuerpo?.setVisible?.(true); },
  };
}

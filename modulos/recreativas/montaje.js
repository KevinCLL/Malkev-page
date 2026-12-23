/**
 * Montaje de las recreativas en La Malkevnia (versión unificada, ver CONTRATO.md).
 *
 *   export default async function montar(M) → { dispose() }
 *
 * - Amuebla la sala `recreativa` con M.registerModule (replace: quita las máquinas provisionales).
 *   La nave pone paredes, suelo, ventanal y luces; aquí van moqueta, neones, sofá, marcador y las
 *   seis máquinas jugables.
 * - Al jugar: M.suspend(), la cámara se acerca a la pantalla (player.eye / yaw / pitch, como la
 *   butaca del cine) y el teclado va a la máquina hasta que pulsas Esc. M.resume() al salir.
 * - Móvil: apaga M.movil mientras juegas y saca el mando táctil propio (cruceta, A, B, START, Salir).
 * - Audio: el de la nave (M.audio.context() + bus 'efectos'); sin M.audio, el suyo propio.
 * - Al acabar cada partida el núcleo emite `malkevnia:arcade` { game, name, score, record }.
 */
import * as THREE from 'three';
import { JUEGOS, crearMandoTactil, esTactil, configurarSonido } from './recreativas.js';
import { crearSala } from './sala-recreativa.js';

export default async function montar(M) {
  if (!M?.registerModule) throw new Error('recreativas: la nave no tiene registerModule');
  const TOUCH = M.TOUCH ?? esTactil();
  const player = M.player;

  if (M.audio?.context) {
    configurarSonido({
      contexto: () => { try { return M.audio.context(); } catch { return null; } },
      destino: () => { try { return M.audio.bus?.('efectos') || null; } catch { return null; } },
    });
  }

  let sala = null, jugando = null, guardado = null, anim = null, mando = null, ayuda = null, ganancia = null;

  const calidad = () => { try { return M.calidad?.() || (TOUCH ? 'media' : 'alta'); } catch { return 'alta'; } };
  const angulo = a => Math.atan2(Math.sin(a), Math.cos(a));

  // pose del jugador que mira a la pantalla desde `vista`
  function pose(v) {
    const dx = v.objetivo.x - v.posicion.x, dy = v.objetivo.y - v.posicion.y, dz = v.objetivo.z - v.posicion.z;
    return { x: v.posicion.x, z: v.posicion.z, eye: v.posicion.y, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }

  function animar(dt) {
    if (!anim) return;
    anim.t = Math.min(1, anim.t + dt / anim.dur);
    const k = anim.t < 0.5 ? 4 * anim.t ** 3 : 1 - Math.pow(-2 * anim.t + 2, 3) / 2;
    const a = anim.desde, b = anim.hasta;
    player.x = a.x + (b.x - a.x) * k;
    player.z = a.z + (b.z - a.z) * k;
    player.eye = a.eye + (b.eye - a.eye) * k;
    player.yaw = a.yaw + angulo(b.yaw - a.yaw) * k;
    player.pitch = a.pitch + (b.pitch - a.pitch) * k;
    if (anim.t >= 1) { const f = anim.fin; anim = null; f?.(); }
  }

  function pintarAyuda(m) {
    if (TOUCH) return;
    if (!ayuda) {
      ayuda = document.createElement('div');
      ayuda.style.cssText = 'position:fixed;z-index:5;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);pointer-events:none;padding:8px 14px;max-width:calc(100vw - 32px);text-align:center;background:var(--panel,rgba(18,12,36,.74));border:1px solid var(--line,rgba(170,140,255,.28));border-radius:12px;font:400 12px/1.7 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--muted,#a99cd6)';
      document.body.appendChild(ayuda);
    }
    const b = m.info.mando.botones || {};
    const dirs = { cuatro: '◀▶▲▼', horizontal: '◀ ▶', vertical: '▲ ▼', ninguna: '' }[m.info.mando.direcciones || 'cuatro'];
    const partes = [];
    if (dirs) partes.push(`${dirs} flechas o WASD`);
    if (b.a) partes.push(`A ${b.a.toLowerCase()} (Espacio o Z)`);
    if (b.b) partes.push(`B ${b.b.toLowerCase()} (X)`);
    partes.push('START Intro', 'Esc levantarte');
    ayuda.textContent = `${m.info.titulo} · ${partes.join(' · ')}`;
    ayuda.hidden = false;
  }

  // teclado: solo mientras juegas, en fase de captura para que la nave no lo vea
  function tecla(e) {
    if (!jugando) return;
    if (e.type === 'keydown' && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); e.stopPropagation(); salir(); return; }
    const usado = sala.input(e);
    if (usado || e.type === 'keydown') { e.stopPropagation(); }
    if (usado) e.preventDefault();
  }

  function bajarMusica(on) {
    try {
      const bus = M.audio?.bus?.('musica');
      if (!bus?.gain) return;
      const ctx = bus.context;
      if (on) { ganancia = bus.gain.value; bus.gain.setTargetAtTime(ganancia * 0.25, ctx.currentTime, 0.3); }
      else if (ganancia != null) { bus.gain.setTargetAtTime(ganancia, ctx.currentTime, 0.4); ganancia = null; }
    } catch {}
  }

  function entrar(m) {
    if (jugando || anim || !sala) return;
    jugando = m;
    guardado = { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch, eye: player.eye };
    M.suspend?.();
    player.seated = true;
    sala.jugar(m);
    bajarMusica(true);
    const desde = { x: player.x, z: player.z, eye: player.eye ?? (M.camera?.position.y || 1.6), yaw: player.yaw, pitch: player.pitch };
    anim = { t: 0, dur: 0.7, desde, hasta: pose(sala.vista(m, M.camera)), fin: () => {
      if (TOUCH) { M.movil?.setEnabled?.(false); mando.mostrar(m.info); }
      pintarAyuda(m);
    } };
    addEventListener('keydown', tecla, true);
    addEventListener('keyup', tecla, true);
  }

  function salir(inmediato = false) {
    if (!jugando) return;
    removeEventListener('keydown', tecla, true);
    removeEventListener('keyup', tecla, true);
    sala.soltar();
    bajarMusica(false);
    mando?.ocultar();
    if (ayuda) ayuda.hidden = true;
    if (TOUCH) M.movil?.setEnabled?.(true);
    jugando = null;
    const g = guardado;
    const terminar = () => { player.seated = false; player.eye = undefined; M.resume?.(); };
    if (inmediato || !g) { if (g) Object.assign(player, { x: g.x, z: g.z, yaw: g.yaw, pitch: g.pitch }); anim = null; terminar(); return; }
    const desde = { x: player.x, z: player.z, eye: player.eye, yaw: player.yaw, pitch: player.pitch };
    anim = { t: 0, dur: 0.55, desde, hasta: { x: g.x, z: g.z, eye: g.eye ?? 1.6, yaw: g.yaw, pitch: g.pitch }, fin: terminar };
  }

  // si la nave cambia de modo (universo, vuelo…) o te teletransporta, te levantas
  const alModo = e => { if (jugando && e.detail?.mode && e.detail.mode !== 'nave') salir(true); };
  const alTeleport = () => { if (jugando) salir(true); };
  const alCalidad = e => { const c = e.detail?.calidad || e.detail?.preset; if (c && sala) sala.setCalidad(c); };
  const alResize = () => { if (jugando && !anim) Object.assign(player, pose(sala.vista(jugando, M.camera))); };
  addEventListener('malkevnia:mode', alModo);
  addEventListener('malkevnia:teleport', alTeleport);
  addEventListener('malkevnia:quality', alCalidad);
  addEventListener('resize', alResize);

  mando = crearMandoTactil({ onInput: evt => sala?.input(evt), onSalir: () => salir(), zIndex: 20 });

  const handle = await M.registerModule('recreativa', {
    mount(ctx) {
      const r = ctx.room;
      if (!r) throw new Error('recreativas: la nave no tiene sala «recreativa»');
      sala = crearSala({
        juegos: JUEGOS, casco: false, luces: false, calidad: calidad(),
        origen: { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, ancho: r.x1 - r.x0, fondo: r.z1 - r.z0, alto: r.height || 3,
        alUsar: m => entrar(m),
      });
      ctx.group.add(sala.grupo);
      sala.colisiones.forEach(c => ctx.addCollider(...c));
      sala.interacciones.forEach(it => ctx.addInteract(it));
      ctx.onFrame((t, dt) => { animar(dt); sala.actualizar(dt, M.camera); });
    },
    unmount() { salir(true); sala?.dispose(); sala = null; },
  }, { replace: true });

  return {
    sala,
    dispose() {
      salir(true);
      removeEventListener('malkevnia:mode', alModo);
      removeEventListener('malkevnia:teleport', alTeleport);
      removeEventListener('malkevnia:quality', alCalidad);
      removeEventListener('resize', alResize);
      mando?.dispose();
      ayuda?.remove();
      handle?.unmount?.();
    },
  };
}

export { THREE };

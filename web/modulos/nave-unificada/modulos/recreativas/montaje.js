/**
 * Montaje de las recreativas en La Malkevnia (versión unificada, ver CONTRATO.md).
 *
 *   export default async function montar(M) → { sala, jugar(id), salir(), dispose() }
 *
 * - Amuebla la sala `recreativa` con M.registerModule (replace: quita las máquinas provisionales).
 *   La nave pone paredes, suelo, ventanal y luces; aquí van moqueta, neones, sofá, marcador y las
 *   seis máquinas jugables.
 * - Al jugar: M.suspend(), la cámara se acerca a la pantalla (player.eye / yaw / pitch, como la
 *   butaca del cine) y el teclado va a la máquina hasta que pulsas Esc. M.resume() al levantarte.
 * - Móvil: apaga M.movil mientras juegas y saca el mando táctil propio (cruceta, A, B, START, Salir).
 * - Audio: el de la nave (M.audio.context() + bus 'efectos') y la música baja mientras juegas;
 *   sin M.audio, el suyo propio.
 * - Al acabar cada partida el núcleo emite `malkevnia:arcade` { game, name, score, record }.
 * - Enlace directo: `#recreativas` lleva a la sala y `#recreativas-<id>` te sienta en esa máquina
 *   (la capa unificada lo convierte en el evento `malkevnia:destino`).
 *
 * No hace falta para arrancar: si falla, la nave sigue igual con la sala provisional.
 */
import { JUEGOS, crearMandoTactil, esTactil, alTocar, configurarSonido } from './recreativas.js';
import { crearSalaPorTandas } from './sala-recreativa.js';

const OJO = 1.65;                 // altura de los ojos de la nave (EYE en nave-3d/index.html)
const ENTRAR = 0.7, SALIR = 0.55; // segundos que tarda la cámara en acercarse y en volver

// Mientras juegas, los avisos y los logros de la nave salen a la izquierda de la pantalla: en el centro taparían la partida.
// `--rm-ancho` es lo que ocupa a lo ancho la pantalla de la máquina, con su marco, vista desde `sala.vista`. Con el dedo sale un
// solo aviso a la vez y los logros van en una línea, como los pone la nave en un móvil; en una tableta apaisada, el sitio libre
// está arriba y entre los botones.
const AVISOS = `
html[data-rm-juega] :is(#mk-toasts,.lg-avisos){left:calc(16px + env(safe-area-inset-left,0px))!important;right:auto!important;transform:none;justify-items:start!important}
html[data-rm-juega] .mk-toast{border-radius:14px}
html[data-rm-juega=teclas] :is(#mk-toasts,.lg-avisos){width:clamp(200px,calc(50vw - var(--rm-ancho)/2 - 28px),410px)!important}
html[data-rm-juega=teclas] #mk-toasts{bottom:60px!important}
html[data-rm-juega=teclas] .lg-avisos{top:14px!important}
@media (max-width:1110px){html[data-rm-juega=teclas] #mk-toasts{bottom:78px!important}}
html[data-rm-juega~=dedos] .mk-toast{padding:8px 12px;font-size:12px;line-height:1.35;letter-spacing:0}
html[data-rm-juega~=dedos] .mk-toast:not(:last-child){display:none}
html[data-rm-juega~=dedos] .lg-aviso{grid-template-columns:auto minmax(0,1fr);gap:9px;max-width:100%;box-sizing:border-box;padding:5px 16px 5px 5px;border-radius:999px}
html[data-rm-juega~=dedos] .lg-aviso .lg-ico{width:32px;height:32px;box-sizing:border-box;border-radius:50%}
html[data-rm-juega~=dedos] .lg-aviso .lg-ico svg{width:17px;height:17px}
html[data-rm-juega~=dedos] .lg-aviso b{margin:0;font-size:13px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-rm-juega~=dedos] .lg-aviso :is(.lg-eb,p,.lg-x,.lg-kbd){display:none}
@media (orientation:portrait){
html[data-rm-juega~=dedos] .lg-avisos{top:calc(68px + env(safe-area-inset-top,0px))!important}
html[data-rm-juega~=dedos] #mk-toasts{bottom:calc(190px + env(safe-area-inset-bottom,0px))!important}
html[data-rm-juega~=lados] .lg-avisos{top:calc(12px + env(safe-area-inset-top,0px))!important;width:calc(100vw - 226px)!important}
html[data-rm-juega~=lados] #mk-toasts{bottom:calc(130px + env(safe-area-inset-bottom,0px))!important;width:min(410px,calc(100vw - 206px))}}
@media (orientation:landscape){
html[data-rm-juega~=dedos] .lg-avisos{top:calc(8px + env(safe-area-inset-top,0px))!important}
html[data-rm-juega~=dedos] #mk-toasts{left:200px!important;width:calc(100vw - 410px);bottom:calc(14px + env(safe-area-inset-bottom,0px))!important}
html[data-rm-juega~=lados] #mk-toasts{left:calc(16px + env(safe-area-inset-left,0px))!important;width:calc(50vw - var(--rm-ancho)/2 - 24px);bottom:calc(130px + env(safe-area-inset-bottom,0px))!important}}
@media (orientation:landscape) and (max-height:500px){
html[data-rm-juega~=dedos] :is(#mk-toasts,.lg-avisos){left:calc(16px + env(safe-area-inset-left,0px))!important;top:calc(12px + env(safe-area-inset-top,0px))!important;bottom:auto!important;width:max(150px,calc(50vw - var(--rm-ancho)/2 - 24px))!important}
html[data-rm-juega~=dedos] #mk-toasts{top:calc(64px + env(safe-area-inset-top,0px))!important}}
`;

export default async function montar(M) {
  if (!M?.registerModule) throw new Error('recreativas: la nave no tiene registerModule');
  const TOUCH = M.TOUCH ?? esTactil();
  const player = M.player;

  let sordo = null;
  if (M.audio?.context) {
    configurarSonido({
      // sin audio-nave a bordo, uno propio (la nave lo registra y lo calla con su botón)
      contexto: () => { try { return M.audio.context() || (window.AudioNave ? null : new (window.AudioContext || window.webkitAudioContext)()); } catch { return null; } },
      destino: () => { try { return M.audio.bus?.('efectos') || null; } catch { return null; } },
      silencio: M.audio.on === false,
    });
    // el bus compartido cuelga detrás del volumen general de audio-nave: «Sonido: no» hay que aplicarlo aquí
    sordo = M.audio.onChange?.(on => configurarSonido({ silencio: !on }));
  }

  let sala = null, mando = null, ayuda = null, musica = null, encender = null;
  let jugando = null;      // máquina en la que estás sentado (también mientras la cámara se acerca o vuelve)
  let saliendo = false;    // la cámara está volviendo a tu sitio
  let guardado = null;     // de dónde venías
  let anim = null;

  const calidad = () => { try { return M.calidad?.() || (TOUCH ? 'media' : 'alta'); } catch { return 'alta'; } };
  const giroCorto = a => Math.atan2(Math.sin(a), Math.cos(a));

  // pose del jugador que mira a la pantalla desde `vista`
  function pose(v) {
    const dx = v.objetivo.x - v.posicion.x, dy = v.objetivo.y - v.posicion.y, dz = v.objetivo.z - v.posicion.z;
    return { x: v.posicion.x, z: v.posicion.z, eye: v.posicion.y, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
  }
  const poseActual = () => ({ x: player.x, z: player.z, eye: player.eye ?? OJO, yaw: player.yaw, pitch: player.pitch });

  function mover(hasta, dur, fin) { anim = { t: 0, dur, desde: poseActual(), hasta, fin }; }
  function animar(dt) {
    if (!anim) return;
    anim.t = Math.min(1, anim.t + dt / anim.dur);
    const k = anim.t < 0.5 ? 4 * anim.t ** 3 : 1 - Math.pow(-2 * anim.t + 2, 3) / 2;
    const a = anim.desde, b = anim.hasta;
    player.x = a.x + (b.x - a.x) * k;
    player.z = a.z + (b.z - a.z) * k;
    player.eye = a.eye + (b.eye - a.eye) * k;
    player.yaw = a.yaw + giroCorto(b.yaw - a.yaw) * k;
    player.pitch = a.pitch + (b.pitch - a.pitch) * k;
    if (anim.t >= 1) { const f = anim.fin; anim = null; f?.(); }
  }

  /* ----- lo que se ve alrededor de la partida */
  // el rótulo, el plano, la ayuda, la mirilla y los botones de la nave taparían los marcadores o el mando
  const estorbos = () => ['room', 'mini', 'help', 'cross', 'mk-barra', 'mk-pildoras', TOUCH && 'sound'].filter(Boolean).map(id => document.getElementById(id)).filter(Boolean);
  function limpiarHud(on) {
    for (const el of estorbos()) el.style.visibility = on ? 'hidden' : '';
    const raiz = document.documentElement;
    if (!on) { delete raiz.dataset.rmJuega; return; }
    if (!document.getElementById('recreativas-avisos')) { const s = document.createElement('style'); s.id = 'recreativas-avisos'; s.textContent = AVISOS; document.head.appendChild(s); }
    const { ancho, alto, mando: { direcciones } } = jugando.info;
    raiz.dataset.rmJuega = !TOUCH ? 'teclas' : direcciones === 'cuatro' ? 'dedos' : 'dedos lados';
    raiz.style.setProperty('--rm-ancho', `${alto > ancho ? (TOUCH ? 78 : 64) : TOUCH ? 138 : 110}vh`);
  }

  function pintarAyuda(m) {
    if (TOUCH) return;
    if (!ayuda) {
      ayuda = document.createElement('div');
      ayuda.id = 'recreativas-ayuda';
      ayuda.style.cssText = 'position:fixed;z-index:var(--z-hud,5);left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);pointer-events:none;box-sizing:border-box;padding:9px 15px;width:max-content;max-width:calc(100vw - 280px);text-align:center;background:var(--panel,rgba(18,12,36,.74));outline:1px solid var(--line,rgba(170,140,255,.28));outline-offset:-1px;border-radius:12px;font:400 12px/1.7 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--muted,#a99cd6)';
      document.body.appendChild(ayuda);
    }
    const b = m.info.mando.botones || {};
    const dirs = { cuatro: 'Flechas o WASD', horizontal: 'Flechas o A y D', vertical: 'Flechas o W y S', ninguna: '' }[m.info.mando.direcciones || 'cuatro'];
    const partes = dirs ? [dirs] : [];
    if (b.a) partes.push(`A ${b.a.toLowerCase()} (Espacio o Z)`);
    if (b.b) partes.push(`B ${b.b.toLowerCase()} (X)`);
    partes.push('START Intro', 'Esc levantarte');
    ayuda.textContent = `${m.info.titulo} · ${partes.join(' · ')}`;
    ayuda.hidden = false;
  }

  function bajarNave(m) {
    const on = !!m;
    // los juegos con música propia (Púlsar) callan la de la nave; los demás la dejan de fondo, como los motores
    if (typeof M.audio?.duck === 'function') {
      M.audio.duck('musica', on ? (m.info.musica ? 0 : 0.25) : 1);
      for (const capa of ['ambiente', 'motores']) M.audio.duck(capa, on ? 0.35 : 1);
      return;
    }
    try {
      const bus = M.audio?.bus?.('musica');
      if (!bus?.gain) return;
      const ahora = bus.context.currentTime;
      if (on && musica == null) { musica = bus.gain.value; bus.gain.setTargetAtTime(musica * 0.25, ahora, 0.3); }
      else if (!on && musica != null) { bus.gain.setTargetAtTime(musica, ahora, 0.4); musica = null; }
    } catch { /* sin bus de música */ }
  }

  /* ----- teclado: solo mientras estás en una máquina, en fase de captura para que la nave no lo vea.
           Se queda las teclas hasta que la cámara ha vuelto: player.seated sigue puesto hasta entonces
           y otras salas (la butaca del cine) lo toman como suyo. */
  function tecla(e) {
    if (!jugando) return;
    e.stopImmediatePropagation();
    if (saliendo || (e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey))) return;   // los atajos del navegador siguen funcionando
    if (e.code !== 'Escape' && sala.input(e)) { e.preventDefault(); return; }
    // Retroceso también levanta (en pantalla completa Esc es del navegador), salvo al escribir las iniciales
    if (e.type === 'keydown' && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); salir(); }
  }
  let sinToques = null;
  function escuchar(on) {
    const f = on ? addEventListener : removeEventListener;
    f('keydown', tecla, true); f('keyup', tecla, true);
    sinToques?.(); sinToques = on ? alTocar(() => { if (!anim && !saliendo) sala.input({ type: 'toque' }); }) : null;
  }

  /* ----- sentarse y levantarse */
  function entrar(m) {
    if (jugando || !sala || !m) return false;
    jugando = m; saliendo = false;
    guardado = poseActual();
    M.suspend?.();
    player.seated = true;
    if (TOUCH) M.movil?.setEnabled?.(false);
    limpiarHud(true);
    bajarNave(m);
    escuchar(true);
    sala.jugar(m);
    mover(pose(sala.vista(m, M.camera, { tactil: TOUCH })), ENTRAR, () => { if (TOUCH) mando.mostrar(m.info); else pintarAyuda(m); });
    return true;
  }

  function salir(inmediato = false) {
    if (!jugando || (saliendo && !inmediato)) return;
    if (!saliendo) {
      saliendo = true;
      sala.soltar();
      bajarNave(null);
      mando?.ocultar();
      if (ayuda) ayuda.hidden = true;
    }
    const terminar = () => {
      escuchar(false);
      jugando = null; saliendo = false; anim = null;
      player.seated = false; player.eye = undefined;
      limpiarHud(false);
      if (TOUCH) M.movil?.setEnabled?.(true);
      M.resume?.();
    };
    if (inmediato) { terminar(); return; }
    mover(guardado, SALIR, terminar);
  }

  /** Te lleva a la sala desde cualquier punto de la nave y, si `id` es una máquina, te sienta en ella. */
  function llevar(id) {
    const m = sala?.maquinas.find(q => q.id === id);
    if (!m) { if (sala) (M.irASala || M.goRoom)?.('recreativa'); return false; }
    if (jugando === m && !saliendo) return true;
    if (jugando) salir(true);
    const it = sala.interacciones.find(q => q.maquina === m.id);
    if (Math.hypot(player.x - it.x, player.z - it.z) < 2.5) return entrar(m);
    const c = sala.centroPantalla(m), yaw = Math.atan2(it.x - c.x, it.z - c.z);
    const ir = () => { M.teleport?.(it.x, it.z, yaw); player.pitch = -0.1; entrar(m); };
    if (M.fadeTo) M.fadeTo(ir); else ir();
    return true;
  }

  // enlaces directos (#recreativas, #recreativas-kallax): si embarcaste antes de que esto cargara, el aviso ya pasó
  const alDestino = e => { if (e.detail?.modo === 'recreativas') llevar(e.detail.id); };
  function destinoPerdido() {
    if (!document.getElementById('start')?.hidden) return;
    const h = location.hash.replace(/^#/, ''), corto = /^recreativas(?:-(\w+))?$/.exec(h), q = new URLSearchParams(h || location.search);
    if (corto || q.get('modo') === 'recreativas') llevar(corto ? corto[1] : q.get('id'));
  }

  // si la nave cambia de modo (universo, vuelo…) o te teletransporta, te levantas donde estés
  const alModo = e => { if (jugando && e.detail?.mode && e.detail.mode !== 'nave') salir(true); };
  const alTeleport = () => { if (jugando) salir(true); };
  const alCalidad = e => { const c = e.detail?.calidad; if (c && sala) sala.setCalidad(c); };
  const alRedimensionar = () => {
    if (!jugando || saliendo) return;
    const p = pose(sala.vista(jugando, M.camera, { tactil: TOUCH }));
    if (anim) anim.hasta = p; else Object.assign(player, p);
  };
  addEventListener('malkevnia:mode', alModo);
  addEventListener('malkevnia:teleport', alTeleport);
  addEventListener('malkevnia:quality', alCalidad);
  addEventListener('malkevnia:destino', alDestino);
  addEventListener('resize', alRedimensionar);

  mando = crearMandoTactil({ onInput: evt => sala?.input(evt), onSalir: () => salir(), zIndex: 20 });

  // Crear los juegos pinta en lienzos que lleva la tarjeta gráfica. Con la nave compilando sombreadores, la primera vez Chrome pone detrás
  // un programa suyo y nadie recibe respuesta hasta que se vacía la cola: se empieza cuando la nave dice que ya está.
  const naveLista = M.preparada || Promise.race([
    new Promise(r => addEventListener('malkevnia:loaded', () => queueMicrotask(() => r(M.preparada)), { once: true })),
    new Promise(r => setTimeout(r, 90000)),   // una nave que no avisa
  ]);

  let quitada = false;
  const handle = await M.registerModule('recreativa', {
    async mount(ctx) {
      const r = ctx.room;
      if (!r) throw new Error('recreativas: la nave no tiene sala «recreativa»');
      const nueva = await crearSalaPorTandas({
        juegos: JUEGOS, casco: false, luces: false, calidad: calidad(), tactil: TOUCH, aplazar: true, cuando: naveLista,
        origen: { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }, ancho: r.x1 - r.x0, fondo: r.z1 - r.z0, alto: r.height || 3,
        alUsar: entrar,
        alAviso: (texto, op) => M.hud?.toast?.(texto, op),
      });
      if (quitada) { nueva.dispose(); return; }   // la han desmontado mientras se hacía
      sala = nueva;
      ctx.group.add(sala.grupo);
      sala.colisiones.forEach(c => ctx.addCollider(...c));
      for (const it of [...sala.interacciones, ...sala.extras]) ctx.addInteract(it);
      ctx.onFrame((t, dt) => { animar(dt); sala.actualizar(dt, M.camera); });
    },
    unmount() { quitada = true; salir(true); sala?.dispose(); sala = null; },
  }, { replace: true });
  encender = M.atenuar?.('recreativa', 0.55) || null;   // a media luz mandan los neones y las pantallas
  destinoPerdido();

  return {
    sala,
    /** Sienta al jugador en una máquina: 'cinturon' | 'kallax' | 'flipper' | 'pulsar' | 'carrera' | 'atraque' */
    jugar: id => llevar(id),
    salir: () => salir(),
    dispose() {
      salir(true);
      removeEventListener('malkevnia:mode', alModo);
      removeEventListener('malkevnia:teleport', alTeleport);
      removeEventListener('malkevnia:quality', alCalidad);
      removeEventListener('malkevnia:destino', alDestino);
      removeEventListener('resize', alRedimensionar);
      encender?.();
      sordo?.();
      mando?.dispose();
      ayuda?.remove();
      handle?.unmount?.();
    },
  };
}

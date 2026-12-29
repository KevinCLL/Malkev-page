// Capa unificada de La Malkevnia.
// La nave (nave-3d: index.html + integracion.js) la carga como extra (window.MALKEVNIA_EXTRA) cuando ya ha
// montado sus módulos, y le pasa su contexto interno N. Esta capa:
//   1. amplía window.Malkevnia con lo que comparten todos los módulos (bus, hud, pausa, audio, calidad,
//      planetas, datos, i18n, movil, modos) — ver CONTRATO.md;
//   2. emite los eventos del contrato que la nave aún no emite por sí misma;
//   3. enlaza universo → museos, enlaces profundos (#sala=…) y el puente con la web (iframe);
//   4. carga las extensiones de los demás hilos (extensiones.js) con su estado en la pantalla de carga.

import AudioNave from '../modulos/audio-nave/audio-nave.js';
import { crearAudio, vigilarBoton } from './audio.js';
import { catalogo as planetas } from './planetas.js';
import { crearHud, crearCarga, crearBarraTactil, crearListaSalas, vigilarVolver, vigilarLogros, otroPulgar } from './hud.js';
import { crearPausa, botonPlano, ajustesSonido, listaControles } from './pausa.js';
import { leerDestino, rotuloDestino, crearPuente, mismoOrigenPadre, enlaceDe } from './enlaces.js';
import { vigilarUniverso } from './universo-extra.js';
import { amueblar, fundirEstructura } from './retoques.js';
import { crearVisibilidad } from './visibilidad.js';
import { preparar, afinar, elTelon, elEmbarque } from './arranque.js';
import { crearAdelanto } from './adelanto.js';
import { turno } from './ritmo.js';
import { ensayar } from './ensayo.js';
import { vigilar, timon, recordado, anotar, topeDe } from './calidad.js';
import { crearDiagnostico, empieza, acaba } from './diagnostico.js';
import { crearIr } from './ir.js';
import { dormir } from './siesta.js';
import { oscurecer, aNegro, abrirSobre } from './fundido.js';
import { despedirse } from './despedida.js';
import { vigilarApagones } from './apagon.js';
import EXTENSIONES from './extensiones.js';

const VERSION = '2.0.0';
const PRE = 'malkevnia:';

export default async function capa(N) {
  const M = window.Malkevnia;
  const $ = id => document.getElementById(id);

  /* ---------- bus de eventos ---------- */
  const bus = {
    on(ev, fn) { const h = e => fn(e.detail, e); addEventListener(PRE + ev, h); return () => removeEventListener(PRE + ev, h); },
    once(ev, fn) { const h = e => fn(e.detail, e); addEventListener(PRE + ev, h, { once: true }); return () => removeEventListener(PRE + ev, h); },
    emit(ev, detail) { dispatchEvent(new CustomEvent(PRE + ev, { detail })); },
  };
  // eventos que la nave ya emite por su cuenta: si aparecen, la capa deja de imitarlos
  const nativos = new Set();
  let imitando = false;
  const DERIVADOS = ['use', 'teleport', 'pause', 'screening', 'scan', 'land', 'landmark', 'post', 'item'];
  // la nave v4 (con N.emit) ya emite todos los del contrato: entonces la capa no imita ninguno
  if (typeof N.emit === 'function') DERIVADOS.forEach(ev => nativos.add(ev));
  for (const ev of DERIVADOS) addEventListener(PRE + ev, () => { if (!imitando) nativos.add(ev); });
  const derivar = (ev, d) => { if (nativos.has(ev)) return; imitando = true; try { bus.emit(ev, d); } finally { imitando = false; } };

  /* ---------- HUD, pausa y carga ---------- */
  const hud = crearHud(); vigilarVolver(bus); vigilarLogros(bus); otroPulgar();
  const pausa = crearPausa();
  const carga = crearCarga({ alAvanzar: f => elEmbarque()?.avance(f) });

  /* ---------- modos ---------- */
  const modos = { actual: 'nave', id: null, instancia: null };
  let enlaceModo = null;   // enlace del modo que se está abriendo con modos.entrar
  bus.on('mode', d => {
    const prev = modos.actual; modos.actual = d?.mode || 'nave'; modos.id = d?.id ?? null;
    document.documentElement.classList.toggle('mk-fuera', modos.actual !== 'nave');   // estilo.css para con ella lo que se anima debajo del viaje
    if (d && d.prev === undefined) d.prev = prev;
    // el enlace que vuelve a este mismo sitio: la web lo pone en la barra de direcciones (los museos y las superficies a pie comparten modo)
    if (d && d.enlace === undefined) d.enlace = modos.actual === 'nave' || modos.actual === 'intro' ? null : enlaceModo || enlaceDe(modos.actual, modos.id);
    if (modos.actual === 'nave') { modos.instancia = null; if (prev !== 'nave') pausa.cerrar(); }   // Esc justo al pedir un viaje abre también la pausa: al volver seguía puesta
    hud.visible(modos.actual === 'nave' && !!$('start')?.hidden);
  });
  hud.visible(!!$('start')?.hidden); bus.once('start', () => setTimeout(() => hud.visible(modos.actual === 'nave'), 0));   // tras la portada
  bus.on('modeready', d => { if (d?.mode === modos.actual) modos.instancia = d.instancia ?? null; });

  /* ---------- audio compartido ---------- */
  const audio = crearAudio(AudioNave, { salaActual: () => N.lastRoom?.id });
  vigilarBoton($('sound'));

  /* ---------- calidad (modo rendimiento) ---------- */
  let RP = null;
  try { RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href); } catch { RP = null; }
  let afinador = null;
  try { afinador = afinar(RP, M.renderer); } catch (e) { console.warn('resolución dinámica', e); }
  const presetActual = () => { try { return RP?.ajustes?.()?.preset || RP?.ajustes?.()?.nombre || null; } catch { return null; } };
  const calidad = () => {
    const p = String(presetActual() || '').toLowerCase();
    if (p.startsWith('bajo')) return 'baja';
    if (p.startsWith('medio')) return 'media';
    if (p.startsWith('alto') || p.startsWith('ultra')) return 'alta';
    return N.TOUCH ? 'media' : 'alta';
  };
  // el camarote pide su luz guardada, sus letras y sus texturas desde ya: llegan mientras se montan las demás salas
  import('../modulos/camarote/camarote.js').then(m => m.adelantar?.({ calidad: calidad() }), () => {});
  import('../modulos/sala-maquinas/fuera.js').then(m => m.adelantar?.({ calidad: calidad() }), () => {});
  try { RP?.onChange?.(ev => { if (ev?.tipo === 'preset') bus.emit('quality', { preset: presetActual(), calidad: calidad() }); }); } catch { /* sin rendimiento */ }

  // El gestor de rendimiento sigue a un solo renderer: el que pinta. Si un modo a pantalla completa enseña su
  // { renderer, scene, composer } y no trae resolución adaptativa propia (rendimientoPropio: true, como el
  // universo y las superficies), se le pasa a él mientras dure; al volver a bordo, otra vez a la nave.
  const CON_GESTOR_PROPIO = new Set(['universo', 'superficie']);
  let gestorFuera = false;
  bus.on('modeready', d => {
    const i = d?.instancia;
    if (!RP?.applyPreset || !i || i.rendimientoPropio || CON_GESTOR_PROPIO.has(d.mode)) return;
    if (!i.renderer || i.renderer === M.renderer || !i.scene || !i.composer) return;
    gestorFuera = true;      // solo la resolución: si bajara de nivel aquí, al volver habría que recompilar la nave
    try { RP.applyPreset(i.renderer, i.scene, 'auto', { composer: i.composer, bloom: i.bloom, overrides: { sombras: false } }); RP.autoTune(i.renderer, 60, { cambiarPreset: false }); }
    catch (e) { console.warn('rendimiento en', d.mode, e); }
  });
  bus.on('mode', d => {
    if (!gestorFuera || (d?.mode || 'nave') !== 'nave') return;
    try { RP.applyPreset(M.renderer, M.scene, 'auto', { composer: M.composer, bloom: M.bloom, overrides: { sombras: !!M.sombras } }); afinador = afinar(RP, M.renderer); }
    catch (e) { console.warn('rendimiento de vuelta a la nave', e); } finally { gestorFuera = false; }
  });

  // La resolución a bordo: la mueve `timon` con lo que tarda cada fotograma, y solo mientras se pasea por la nave. Recién embarcado, al
  // volver de un viaje o al cerrar un menú espera un poco, porque esos fotogramas no dicen nada del equipo.
  function gobernar(jugando) {
    if (!RP?.setEscala) return;
    const info = RP.detect?.(M.renderer) || {}, sinMandar = () => RP.preferencias?.()?.dinamica === false;
    const aBordo = () => jugando() && !gestorFuera && !hayModal() && modos.actual === 'nave' && !document.hidden;
    let rumbo = null, dentro = false, sitio = '', quieto = 0;
    const empezar = () => { rumbo = timon({ escala: RP.escala(), minima: RP.ajustes()?.escalaMin, tope: topeDe(recordado(info.gpu)), poner: v => RP.setEscala(v), alCambiar: ({ escala, tope }) => anotar(info.gpu, { nivel: recordado(info.gpu)?.nivel || RP.ajustes()?.nombre, escala, ...(tope < 1 ? { tope, topeT: Date.now() } : {}) }) }); rumbo.descansar(2500); };
    empezar(); RP.onChange?.(ev => { if (ev?.tipo === 'preset' && !gestorFuera) empezar(); });
    M.diagnostico?.oir?.(({ dt, cpu }) => {
      const p = M.player, s = `${p.x.toFixed(2)} ${p.z.toFixed(2)} ${p.yaw.toFixed(3)} ${(p.pitch || 0).toFixed(3)}`; quieto = s === sitio ? quieto + dt : 0; sitio = s;
      if (!aBordo() || sinMandar()) { dentro = false; return; }
      if (!dentro) { dentro = true; rumbo.descansar(2500); }
      rumbo.fotograma({ dt, cpu, quieto, meta: 1000 / (afinador?.objetivoEfectivo || 60) });
    });
    vigilar({ RP, info, aBordo, cambiarYa: n => RP.applyPreset(null, null, n), afinador: () => afinador && { fps: afinador.fps, objetivoEfectivo: afinador.objetivoEfectivo, pausado: !dentro } });
  }

  /* ---------- luces: atenuar una sala sin pisarse entre módulos ---------- */
  // M.atenuar('camarote', .35) → restaurar(). Trabaja por cocientes sobre la intensidad actual y deja el
  // multiplicador vigente en entrada.factor, para que la capa de iluminación lo respete si recalcula.
  const peticionesLuz = new Map();   // entrada de M.luces → Set de { factor }
  const ajustarLuz = (e, f) => {
    const antes = e.factor ?? 1; if (Math.abs(f - antes) < 1e-4) return;
    if (e.luz) e.luz.intensity *= f / antes;
    e.panel?.material?.color?.multiplyScalar(f / antes);
    e.factor = f;
  };
  const atenuar = (sala, factor = 1, { tipo = 'techo' } = {}) => {
    const pet = { factor: Math.min(4, Math.max(.002, Number(factor) || 0)) };   // nunca 0: hay que poder deshacerlo
    const ent = (M.luces || []).filter(e => e.sala === sala && (!tipo || e.tipo === tipo));
    const producto = e => [...peticionesLuz.get(e)].reduce((f, p) => f * p.factor, 1);
    for (const e of ent) { if (!peticionesLuz.has(e)) peticionesLuz.set(e, new Set()); peticionesLuz.get(e).add(pet); ajustarLuz(e, producto(e)); }
    bus.emit('lights', { sala, factor: ent[0]?.factor ?? 1 });
    let hecho = false;
    return () => {
      if (hecho) return; hecho = true;
      for (const e of ent) { peticionesLuz.get(e)?.delete(pet); ajustarLuz(e, producto(e)); }
      bus.emit('lights', { sala, factor: ent[0]?.factor ?? 1 });
    };
  };

  // mientras el capitán duerme en su camarote, la nave baja la voz; y mientras sueña, el sueño tapa la pantalla: no se dibuja
  let durmiendo = false;
  bus.on('sleep', d => {
    elTelon()?.retener(d?.phase === 'dream');
    const ahora = d?.phase === 'start' || d?.phase === 'dream';
    if (ahora === durmiendo) return; durmiendo = ahora;
    for (const c of ['ambiente', 'efectos']) audio.duck(c, ahora ? .3 : 1);
  });

  /* ---------- datos (API del catálogo en malkevnia.com, o respaldo embebido) ---------- */
  const q = new URLSearchParams(location.search);
  const apiBase = q.get('api') || (location.protocol.startsWith('http') && mismoOrigenPadre() ? '/api/v1' : null);
  const datos = {
    api: apiBase,
    async get(ruta, respaldo = null, { ms = 2500 } = {}) {
      if (!apiBase) return respaldo;
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
      try { const r = await fetch(apiBase.replace(/\/$/, '') + '/' + ruta.replace(/^\//, ''), { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
      catch { return respaldo; } finally { clearTimeout(t); }
    },
  };

  /* ---------- textos: la nave habla español; los módulos piden sus cadenas por aquí ---------- */
  const i18n = { idioma: 'es', t: (clave, porDefecto = clave, vars = {}) => String(porDefecto).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') };

  /* ---------- descender a un museo (lanzadera de la nave) ---------- */
  const bajar = async museo => {
    if (N.modules?.lanzadera?.descend) return N.modules.lanzadera.descend(museo);
    // nave antigua: la lanzadera abre un panel con un botón por planeta, lo usamos tal cual
    const it = N.interact?.find(i => /lanzadera/i.test(typeof i.label === 'string' ? i.label : ''));
    if (!it) return M.showPanel('Lanzadera', 'Lanzadera no disponible', 'El módulo de descenso no está a bordo en esta versión.');
    it.run();
    const p = planetas.porId(museo);
    const b = [...document.querySelectorAll('#pBtns .extra button')].find(x => p && x.textContent.trim().toLowerCase().startsWith(p.nombre.toLowerCase()));
    b?.click();
  };
  // Desde el universo hay que cerrarlo antes (si no, su escena seguiría viva debajo del museo). Se mantiene la
  // pantalla en negro para que sea un solo viaje, sin asomarse al puente entre medias.
  let bajando = null;   // con dos clics seguidos se abrían dos museos, uno encima del otro
  const descender = museo => bajando ||= bajarDesde(museo).finally(() => { bajando = null; });
  const bajarDesde = async museo => {
    const salir = modos.actual === 'universo' ? document.querySelector('#uniWrap [data-k="exit"]') : null;
    if (!salir) return bajar(museo);
    const raiz = document.documentElement; raiz.classList.add('mk-negro');
    try {
      const enNave = new Promise(r => { const off = bus.on('mode', d => { if (d?.mode === 'nave') { off(); r(); } }); setTimeout(r, 4000); });
      salir.click(); await enNave;
      await bajar(museo);
    } finally { setTimeout(() => raiz.classList.remove('mk-negro'), 80); }
  };

  /* ---------- modos a pantalla completa (para los módulos nuevos: paseo, superficies…) ---------- */
  // M.modos.entrar(id, { crear, ambiente, botones, idDestino, lienzo = true, salirConEsc = true, botonSalir = true })
  //   crear({ canvas, contenedor, salir, calidad, audio, THREE }) → { start?, stop?, dispose? } (puede ser async)
  //   ambiente: id de M.audio.ambiente al entrar ('espacio', 'paseo', 'superficie:<museo>'…)
  //   botones: botones táctiles mientras dure el modo ([{ id, label, onPress, onRelease }])
  // Devuelve una promesa que se resuelve al volver a la nave. La nave deja de renderizar mientras tanto.
  despedirse({
    lista: () => !!$('start')?.hidden,
    tapada: () => document.hidden || (modos.actual === 'nave' && !!M.modal),
    huella: () => { const p = M.player; return p && modos.actual === 'nave' && !document.documentElement.classList.contains('mk-negro') ? [p.x, p.z, p.yaw, p.pitch].map(v => (+v || 0).toFixed(3)).join() : null; },
  });
  // dónde está el capitán, como enlace. En el atlas y en la cartografía se viaja sin que la nave se entere: se lo preguntan al visor
  const aqui = () => {
    const m = modos.actual, i = modos.instancia, id = m === 'atlas' ? i?.visor?.clave : m === 'sistema' ? i?.sistema?.spec.seed : null;
    return m === 'nave' ? N.lastRoom?.id || '' : id ? `${m}-${encodeURIComponent(id)}` : (enlaceDe(m, modos.id) || '').slice(1);
  };
  // esos dos hornean su cielo una vez y tiran los moldes: si la tarjeta lo pierde, se vuelve a entrar en el mismo sitio
  vigilarApagones({ sitio: aqui, rehacer: () => (modos.actual === 'atlas' || modos.actual === 'sistema') && M.ir(aqui()) });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ponerModo = (m, id) => { const f = N.mode || N.setMode || M.setMode; if (typeof f === 'function') f(m, id); else bus.emit('mode', { mode: m, id, prev: modos.actual }); };
  const deIda = () => document.documentElement.classList.contains('mk-negro');   // un enlace de la web lo lleva a otro sitio (ir.js), y la pantalla sigue en negro
  // Al salir de un viaje, la nave vuelve a coger el ratón. Camino de otro no: se lo quedaba ella y se llegaba sin cursor. Y si se lo dan tarde, lo suelta
  if ($('c')) $('c').requestPointerLock = function (...a) {
    if (deIda()) return Promise.reject(new DOMException('de camino a otro sitio', 'AbortError'));
    const p = Element.prototype.requestPointerLock.apply(this, a);
    p?.then?.(() => { if (modos.actual !== 'nave' && document.pointerLockElement === this) document.exitPointerLock(); }, () => {});
    return p;
  };
  const aclarar = async () => { const f = $('fade'); if (f) { f.style.opacity = 0; if (!deIda()) await wait(600); } };
  modos.entrar = (id, op = {}) => new Promise(async (resolver, rechazar) => {
    if (modos.actual !== 'nave') return rechazar(new Error('ya hay un modo abierto: ' + modos.actual));
    let cerrado; modos.cerrado = new Promise(r => { cerrado = r; });   // se cumple con el viaje cerrado del todo, algo después de que el modo vuelva a ser 'nave'
    const sala = N.lastRoom?.id, luz = await oscurecer();
    if (document.pointerLockElement) document.exitPointerLock();
    N.setAway?.(true); M.movil?.setEnabled?.(!!op.botones); if (op.botones) M.movil?.setButtons?.(op.botones);
    const muteAntes = (() => { try { return AudioNave.getState().muted; } catch { return true; } })();
    enlaceModo = op.enlace || '#' + id + (op.idDestino ? '-' + encodeURIComponent(op.idDestino) : '');
    try { ponerModo(id, op.idDestino ?? null); } finally { enlaceModo = null; }
    if (op.ambiente) setTimeout(() => audio.ambiente(op.ambiente), 60);
    const wrap = document.createElement('div'); wrap.className = 'mk-modo'; wrap.dataset.modo = id;
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000;opacity:0';   // hasta que esté todo negro
    // lienzo: false si el módulo crea su propio canvas dentro de `contenedor`
    const canvas = op.lienzo === false ? null : document.createElement('canvas');
    if (canvas) { canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; wrap.appendChild(canvas); }
    document.body.appendChild(wrap);
    let inst = null, fuera = false;
    luz.negro.then(() => { wrap.style.opacity = ''; });   // ya en negro se destapa, sin esperar al viaje: Chrome no pinta lo que está a cero, y un viaje que ensaye sus paneles mientras se crea no se enteraría de que han salido
    const onKey = e => { if (e.code === 'Escape' && op.salirConEsc !== false) { e.stopPropagation(); salir(); } };
    const salir = async () => {
      if (fuera) return; fuera = true; modos.salir = null;
      removeEventListener('keydown', onKey, true);
      await aNegro();
      try { inst?.stop?.(); } catch (e) { console.warn(e); }
      try { await inst?.dispose?.(); } catch (e) { console.warn(e); }
      inst = null;   // el botón táctil de abajo recuerda todo lo de aquí: el último viaje se quedaba entero en memoria hasta el siguiente
      wrap.remove(); N.setAway?.(false);
      M.movil?.setButtons?.([{ id: 'act', label: 'Usar', onPress: () => N.useNearest?.() }]); M.movil?.setEnabled?.(true);
      try { if (!muteAntes && audio.on) AudioNave.setMuted(false); } catch { /* sin audio */ }
      ponerModo('nave', N.lastRoom?.id ?? sala);   // el modo puede haber dejado al capitán en otra sala (el paseo vuelve por la esclusa)
      await aclarar(); if (modos.actual === 'nave') N.lock?.();   // si ya va a otro viaje, el ratón es de ese
      resolver(); cerrado();
    };
    addEventListener('keydown', onKey, true); modos.salir = salir;
    if (op.botonSalir !== false) {
      const b = document.createElement('button'); b.className = 'btn ghost mk-salir'; b.type = 'button'; b.textContent = '⟵ Volver a la nave';
      b.style.cssText = 'position:absolute;z-index:2;top:calc(14px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));background:var(--panel-denso)';
      b.onclick = salir; wrap.appendChild(b);
    }
    try {
      const i = await op.crear({ canvas, contenedor: wrap, salir, calidad: calidad(), audio, THREE: M.THREE });
      if (fuera) { i?.stop?.(); await i?.dispose?.(); return; }   // se ha ido mientras cargaba: que no se quede pintando a escondidas
      inst = i; await luz.negro; if (fuera) return;               // de aquí en adelante lo suelta `salir`
      inst?.start?.();
      bus.emit('modeready', { mode: id, id: op.idDestino ?? null, instancia: inst || null });
    } catch (e) {
      console.warn('modo', id, e); if (fuera) return; fuera = true; modos.salir = null; removeEventListener('keydown', onKey, true);
      wrap.remove(); N.setAway?.(false); M.movil?.setEnabled?.(true); ponerModo('nave', sala);
      await aclarar(); M.showPanel('Sistemas', 'No se pudo abrir', 'Este módulo no ha respondido. Inténtalo más tarde.');
      cerrado(); return rechazar(e);
    }
    await abrirSobre(wrap, id);
  });

  /* ---------- ¿hay otra interfaz encima de la nave? ---------- */
  const visible = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
  const escribiendo = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };   // la consola del ordenador, por ejemplo
  const hayModal = () => modos.actual !== 'nave' || escribiendo() || visible($('panel')) || visible($('pause')) || visible($('start'))
    || !!N.modules?.bitacora?.reader?.isOpen || !!N.modules?.kallax?.isOpen || !!N.modules?.libreria?.abierto
    || !!M.player?.seated || !!N.modules?.mapa?.isExpanded?.()
    || [...document.querySelectorAll('[aria-modal="true"]')].some(visible);

  /* ---------- pausa y plano sin teclado ---------- */
  // en el móvil no hay Esc ni M (y la nave esconde el plano en pantallas estrechas): dos botones arriba a la derecha
  pausa.abrir = () => {
    if (hayModal() || !$('pause')) return;
    M.suspend?.(); window.__cm?.setEnabled?.(false);
    $('pause').hidden = false; bus.emit('pause', { paused: true });
    const off = bus.on('pause', d => { if (d?.paused) return; off(); window.__cm?.setEnabled?.(true); M.resume?.(); });
  };
  // en ordenador la pausa llega al soltar el ratón (Esc con el puntero capturado). Si el navegador o el visor no
  // dejan capturarlo (modo «arrastra para mirar»), Esc no hacía nada: aquí abre la pausa igualmente
  let tModal = 0;
  // La pantalla de inicio no cuenta: Esc no la cierra, y se perdía el de quien lo pulsa nada más embarcar
  setInterval(() => { if (!visible($('start')) && hayModal()) tModal = performance.now(); }, 200);
  addEventListener('keydown', async e => {
    if (e.code !== 'Escape' || e.defaultPrevented || document.pointerLockElement || performance.now() - tModal < 450 || (deIda() && !e.isTrusted)) return;   // los que manda ir.js para despejar no son del jugador
    while (deIda()) await wait(40);   // aún en negro (ir.js): la pausa sale al llegar a la sala, y si iba a un viaje no sale
    pausa.abrir();
  });
  // la E que te sienta a la consola pone el foco en su línea de órdenes, y esa misma «e» acababa escrita allí
  addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && document.activeElement !== e.target && escribiendo()) e.preventDefault(); });
  if ($('help') && !N.TOUCH) new MutationObserver(() => { const h = $('help'); if (h.innerHTML && !/Esc/.test(h.textContent)) h.insertAdjacentHTML('beforeend', ' · <b>Esc</b> pausa'); }).observe($('help'), { childList: true });
  try { const mapa = N.modules?.mapa, salas = M.layout?.rooms || []; if (mapa?.teleportTo && salas.length) crearListaSalas({ mapa, salas, actual: () => N.lastRoom?.id }); } catch (e) { console.warn('lista de salas', e); }
  if (N.modules?.mapa?.expand) pausa.seccion('Plano de la nave', botonPlano({ pausa, mapa: N.modules.mapa }));
  pausa.seccion('Sonido', ajustesSonido({ audio, boton: $('sound') }));
  pausa.alAbrir(() => { const r = N.lastRoom; pausa.sitio(r ? [r.name, r.sub].filter(Boolean).join(' · ') : ''); });
  // la barra de ayuda acompaña al principio y luego se retira; los mandos quedan en Pausa · Controles
  if ($('help') && !N.TOUCH) {
    let t = 0, visto = false; const ver = s => { $('help').classList.remove('mk-fuera'); clearTimeout(t); t = setTimeout(() => { visto = true; $('help').classList.add('mk-fuera'); }, s * 1000); };
    bus.once('start', () => ver(40)); bus.on('mode', d => { if (d?.mode === 'nave') ver(visto ? 8 : 40); }); bus.on('pause', d => { if (d && !d.paused) ver(visto ? 8 : 40); });
  }
  if (N.TOUCH) {
    const barra = crearBarraTactil({ plano: () => { if (!hayModal()) N.modules?.mapa?.expand?.(); }, menu: () => pausa.abrir() });
    const revisar = () => { barra.mostrar(!!$('start')?.hidden && modos.actual === 'nave'); barra.conPlano(!!N.modules?.mapa && !!$('mini') && getComputedStyle($('mini')).display === 'none'); };
    bus.on('start', () => setTimeout(revisar, 0)); bus.on('mode', revisar); addEventListener('resize', revisar); revisar();
    const ayuda = [...document.querySelectorAll('#ctrls dt')].find(d => /plano/i.test(d.textContent));
    if (ayuda) { ayuda.textContent = 'Arriba a la derecha'; ayuda.nextElementSibling.textContent = 'Plano (toca una sala para ir), pausa y ajustes'; }
  }

  /* ---------- muebles de verdad donde la nave tenía cajas provisionales ---------- */
  // antes de la visibilidad por salas y de las extensiones: las dos cuentan con ellos
  try { M.muebles = await amueblar({ M, baja: calidad() === 'baja' }); } catch (e) { console.warn('muebles', e); }
  try { fundirEstructura({ M }); } catch (e) { console.warn('estructura', e); }

  /* ---------- lo que tapa una puerta cerrada no se dibuja ---------- */
  let visibilidad = null;
  try { visibilidad = crearVisibilidad({ M }); } catch (e) { console.warn('visibilidad por salas', e); }

  /* ---------- amplía la API pública ---------- */
  const ampliar = (obj, extra) => {
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(extra))) {
      const ya = Object.getOwnPropertyDescriptor(obj, k);
      if (ya && !ya.configurable) continue;          // lo fijó la nave: se respeta
      if (ya && k in PROPIOS_NAVE) continue;         // la nave ya lo trae (v4): el suyo manda
      Object.defineProperty(obj, k, { ...d, configurable: true, enumerable: true });
    }
  };
  const PROPIOS_NAVE = { movil: 1, captures: 1, fadeTo: 1 };
  ampliar(M, {
    unificada: VERSION, bus, hud: { toast: hud.toast, pildora: hud.pildora }, pausa, audio, calidad, planetas, datos, i18n, modos,
    diagnostico: crearDiagnostico({ M, sala: () => N.lastRoom?.id || null, modo: () => modos.actual }), descender, ensayar, atenuar, visibilidad, irASala: id => N.goRoom?.(id),
    get movil() { return window.__cm || N.modules?.controles || null; },
    get capturas() { return N.captures; },
    get captures() { return N.captures; },
    get modal() { return hayModal(); },
    fadeTo: N.fadeTo,
  });
  window.MalkevniaAudio = audio;

  /* ---------- eventos que la nave aún no emite ---------- */
  // pausa
  if ($('pause')) new MutationObserver(() => derivar('pause', { paused: !$('pause').hidden })).observe($('pause'), { attributes: true, attributeFilter: ['hidden'] });
  // usar (E o el botón táctil) con algo delante
  const labelActual = () => { const p = $('prompt'); return p && !p.hidden ? p.textContent.replace(/^E\s*/, '').trim() : null; };
  addEventListener('keydown', e => { if (e.code === 'KeyE' && modos.actual === 'nave') { const l = labelActual(); if (l) derivar('use', { label: l, sala: N.lastRoom?.id }); } }, true);
  document.addEventListener('pointerdown', e => { if (e.target?.closest?.('[data-id="act"], #act, .cm-btn')) { const l = labelActual(); if (l) derivar('use', { label: l, sala: N.lastRoom?.id }); } }, true);
  // teletransporte desde el plano
  try { N.modules?.mapa?.onTeleport?.(({ roomId }) => derivar('teleport', { id: roomId, via: 'mapa' })); } catch { /* mapa viejo */ }
  // escanear el planeta de proa
  const scan = N.interact?.find(i => /escanear/i.test(typeof i.label === 'string' ? i.label : ''));
  if (scan) { const run = scan.run; scan.run = (...a) => { const m = N.modules?.planetaProa?.meta || {}; derivar('scan', { seed: m.seed, name: m.nombre, type: m.tipo }); return run(...a); }; }
  // proyección en el cine
  let cineModo = null;
  M.onFrame(() => { const c = N.modules?.cine; if (!c) return; if (c.mode !== cineModo) { const was = cineModo; cineModo = c.mode; if (c.mode === 'proyeccion' && was) derivar('screening', { id: c.current?.slug || c.current?.title, title: c.current?.title }); } });
  // bajar a una superficie y tocar sus hitos
  bus.on('mode', d => {
    if (d?.mode !== 'superficie') return;
    const p = planetas.porId(d.id);
    derivar('land', { id: d.id, name: p?.nombre || d.id, type: 'museo', system: 'malkevnia' });
    let tries = 0; const t = setInterval(() => {
      const box = document.querySelector('#surf .s-txt'); if (!box && ++tries < 40) return; clearInterval(t); if (!box) return;
      let last = '';
      new MutationObserver(() => { const n = box.querySelector('b')?.textContent; if (n && n !== last) { last = n; derivar('landmark', { planet: d.id, id: n, name: n }); } }).observe(box, { childList: true, subtree: true });
    }, 150);
  });
  // abrir una entrada de la bitácora
  try {
    const r = N.modules?.bitacora?.reader || N.modules?.bitacora;
    if (r?.open) { const open = r.open.bind(r); const vistos = new Set(); r.open = (p, ...a) => { const out = open(p, ...a); const c = r.current || p; if (c && typeof c === 'object') { derivar('post', { id: c.id, n: c.n, year: c.year, title: c.title, first: !vistos.has(c.id) }); vistos.add(c.id); } return out; }; }
  } catch { /* sin lector */ }

  /* ---------- universo → museos ---------- */
  vigilarUniverso({ bus, planetas, descender });

  /* ---------- enlaces profundos ---------- */
  let destino = window.MALKEVNIA_DESTINO || leerDestino();
  const rotular = () => { const r = rotuloDestino(destino, planetas); if ($('go')) $('go').textContent = 'EMBARCAR' + (r ? ' · ' + r.toUpperCase() : ''); };
  if (rotuloDestino(destino, planetas)) rotular();
  const cumplir = destino => {
    try {
      if (destino.sala) {
        if (N.goRoom) N.goRoom(destino.sala);
        else { const sp = (N.layout || M.layout)?.rooms?.find(r => r.id === destino.sala)?.spawn; if (sp) M.teleport(sp.x, sp.z, sp.yaw); }
      }
      else if (destino.modo === 'universo') { const p = destino.planeta; M.openUniverse(planetas.porId(p)?.universo || p || undefined); }
      else if (destino.modo === 'vuelo') N.interact?.find(i => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run();
      else if (destino.museo) descender(planetas.porId(destino.museo)?.museo || destino.museo);
      else if (destino.plano) N.modules?.mapa?.expand?.();
      else if (destino.modo) bus.emit('destino', { modo: destino.modo, id: destino.id });   // lo atiende la extensión de ese modo
    } catch (e) { console.warn('destino', e); }
  };
  const ir = crearIr({ M, N, modos, pausa, hayModal, aBordo: () => !!$('start')?.hidden, cumplir, cambiarDestino: d => { destino = window.MALKEVNIA_DESTINO = d; rotular(); } });
  // Embarcar con un destino: negro en el acto, y se abre ya allí. Antes se veía el puente un momento, se oscurecía y se tardaba medio segundo más.
  // Como siempre si es el plano o si aún faltan módulos por montar. Si sale la cinemática (se sabe cuando ya han oído `start` todos), a una sala se
  // va por detrás de ella. Un viaje no se puede abrir ahí debajo, y se acababa en el puente: espera a que termine, salvo que pidan otro sitio antes.
  let montada = false, trasCine = null;
  bus.on('mode', d => {
    if (d?.mode !== 'nave' || !trasCine) return;
    const seguir = trasCine; trasCine = null; seguir();
    // acaba bajando la cámara desde el techo del puente, si nadie lleva la vista. Quien va a otro sitio la lleva, solo mientras ella lo mira
    const P = M.player; if (P.eye == null) { P.eye = 1.65; queueMicrotask(() => { P.eye = undefined; }); }
  });
  const embarcar = () => {
    const cine = modos.actual === 'intro';
    if (cine) trasCine = () => { if (!destino.sala) ir(destino); };
    if (cine ? destino.sala : destino.plano || !montada) setTimeout(() => cumplir(destino), 250); else if (!cine) ir(destino);
  };
  const alEmbarcar = () => { if (!destino.vacio) queueMicrotask(embarcar); };
  if ($('start')?.hidden) alEmbarcar(); else bus.once('start', alEmbarcar);
  ampliar(M, { ir: enlace => { trasCine = enlace && modos.actual === 'intro' ? () => {} : null; return ir(enlace); }, dormir });

  /* ---------- puente con la web ---------- */
  const puente = crearPuente(bus, { irASala: id => N.goRoom?.(id) });
  if (puente.activo) {
    const a = document.createElement('a'); a.href = '/'; a.target = '_top'; a.className = 'btn ghost'; a.textContent = 'Volver a malkevnia.com'; a.style.textDecoration = 'none';
    pausa.seccion('La web', a);
  }

  /* ---------- extensiones de los demás hilos ---------- */
  // Reciben un objeto que es M (API pública) y, para lo que no esté en M, el contexto interno N.
  const MN = new Proxy(M, { get: (t, k) => (k in t ? t[k] : N[k]), has: (t, k) => k in t || k in N });
  const ok = [], fallos = [];
  const cargar = async ext => {
    if (ext.activa && !ext.activa()) return;
    carga.paso(ext.id, ext.nombre); empieza('  ' + ext.id);
    try {
      const url = new URL(ext.entrada, import.meta.url).href;
      const mod = await Promise.race([import(url), new Promise((_, rej) => setTimeout(() => rej(new Error('tiempo agotado')), ext.espera || 60000))]);
      const fn = mod.default || mod.montar || mod.init;
      if (typeof fn !== 'function') throw new Error('sin función de montaje');
      const h = await fn(MN, N);
      (M.extensiones ||= {})[ext.id] = h || true;
      ok.push(ext.id); carga.estado(ext.id, 'listo'); await turno(); await M.adelanto?.alMontar(ext.id);
    } catch (e) { console.warn('extensión', ext.id, e); fallos.push(ext.id); carga.estado(ext.id, 'error'); }
    acaba('  ' + ext.id);
  };
  // no bloquea el arranque de la nave: las extensiones se montan en paralelo y avisan al terminar
  // La iluminación va la primera: en cuanto viste los materiales de la nave, la tarjeta gráfica ya puede ir preparando sombreadores
  // mientras se montan los demás (adelanto.js)
  const telon = elTelon(); if (telon && !telon.abierto) M.adelanto = crearAdelanto(M, { pintar: () => telon.pintar() });
  const luces = EXTENSIONES.filter(e => e.id === 'iluminacion'), resto = EXTENSIONES.filter(e => e.id !== 'iluminacion');
  empieza('módulos'); carga.faltan(EXTENSIONES.filter(e => !e.activa || e.activa()).length);
  Promise.allSettled(luces.map(cargar)).then(() => Promise.allSettled(resto.map(cargar))).then(() => {
    const todos = [...new Set([...(M.failed || []), ...fallos])];
    const listo = todos.length ? `Sistemas en línea, salvo: ${todos.join(', ')}` : 'Todos los sistemas en línea';
    acaba('módulos'); carga.terminar(); montada = true;
    carga.texto(listo);
    bus.emit('loaded', { ok, fallos: todos, version: VERSION });
    const extra = N.TOUCH ? [] : [ok.includes('logros') && ['L', 'Logros y misiones'], ok.includes('cuerpo-fps') && ['H', 'Mirar el reloj'], ok.includes('cuerpo-fps') && ['G', 'Saludar']].filter(Boolean);
    pausa.seccion('Controles', listaControles({ extra }));
    // con todo montado se compila, se sube y se mide una sola vez; después se levanta el telón
    const jugando = () => !!$('start')?.hidden;
    const avanzar = f => { carga.preparacion(f); if (!jugando()) carga.texto(f < 1 ? `Preparando las salas (${Math.round(f * 100)} %)` : listo); };
    const avisarNivel = (nivel, enMarcha) => hud.toast(enMarcha ? `Ajustando la nave a calidad «${nivel}»…` : `Calidad «${nivel}», lista`, { ms: 2600 });
    // varios módulos trabajan al oír `loaded`: la página respira antes de seguir
    M.preparada = turno().then(() => preparar({ M, RP, adelanto: M.adelanto || null, jugando, alAvanzar: avanzar, alCambiar: avisarNivel, fuera: () => gestorFuera || modos.actual !== 'nave' })).catch(e => { console.warn('preparar', e); avanzar(1); return null; }).then(r => {
      try { gobernar(jugando); } catch (e) { console.warn('resolución a bordo', e); }
      elTelon()?.abrir(); elEmbarque()?.terminar();
      return r;
    });
  });

  console.info(`[Malkevnia] capa unificada ${VERSION} · ${EXTENSIONES.length} extensiones`);
  return { version: VERSION };
}

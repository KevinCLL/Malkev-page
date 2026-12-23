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
import { crearHud, crearPausa, crearCarga } from './hud.js';
import { leerDestino, rotuloDestino, crearPuente, mismoOrigenPadre } from './enlaces.js';
import { vigilarUniverso } from './universo-extra.js';
import EXTENSIONES from './extensiones.js';

const VERSION = '1.0.0';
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
  const hud = crearHud();
  const pausa = crearPausa();
  const carga = crearCarga();

  /* ---------- modos ---------- */
  const modos = { actual: 'nave', id: null, instancia: null };
  bus.on('mode', d => { const prev = modos.actual; modos.actual = d?.mode || 'nave'; modos.id = d?.id ?? null; if (d && d.prev === undefined) d.prev = prev; if (modos.actual === 'nave') modos.instancia = null; hud.visible(modos.actual === 'nave'); });
  bus.on('modeready', d => { if (d?.mode === modos.actual) modos.instancia = d.instancia ?? null; });

  /* ---------- audio compartido ---------- */
  const audio = crearAudio(AudioNave, { salaActual: () => N.lastRoom?.id });
  vigilarBoton($('sound'));

  /* ---------- calidad (modo rendimiento) ---------- */
  let RP = null;
  try { RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href); } catch { RP = null; }
  const presetActual = () => { try { return RP?.ajustes?.()?.preset || RP?.ajustes?.()?.nombre || null; } catch { return null; } };
  const calidad = () => {
    const p = String(presetActual() || '').toLowerCase();
    if (p.startsWith('bajo')) return 'baja';
    if (p.startsWith('medio')) return 'media';
    if (p.startsWith('alto') || p.startsWith('ultra')) return 'alta';
    return N.TOUCH ? 'media' : 'alta';
  };
  try { RP?.onChange?.(ev => { if (ev?.tipo === 'preset') bus.emit('quality', { preset: presetActual(), calidad: calidad() }); }); } catch { /* sin rendimiento */ }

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

  /* ---------- i18n (JSON compartido del hilo de la web, cuando exista) ---------- */
  let cadenas = null;
  const i18n = { idioma: document.documentElement.lang || 'es', t: (clave, porDefecto = clave, vars = {}) => String((cadenas && cadenas[clave]) || porDefecto).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') };
  if (window.MALKEVNIA_I18N) fetch(new URL(window.MALKEVNIA_I18N, document.baseURI)).then(r => r.ok ? r.json() : null).then(j => { if (j) cadenas = j[i18n.idioma] || j.strings || j; }).catch(() => {});

  /* ---------- descender a un museo (lanzadera de la nave) ---------- */
  const descender = async museo => {
    if (N.modules?.lanzadera?.descend) return N.modules.lanzadera.descend(museo);
    // la lanzadera de la nave abre un panel con un botón por planeta: lo usamos tal cual
    const salir = document.querySelector('#uniWrap [data-k="exit"]');
    if (salir) { salir.click(); await new Promise(r => { const off = bus.on('mode', d => { if (d?.mode === 'nave') { off(); r(); } }); setTimeout(r, 4000); }); await new Promise(r => setTimeout(r, 700)); }
    const it = N.interact?.find(i => /lanzadera/i.test(typeof i.label === 'string' ? i.label : ''));
    if (!it) return M.showPanel('Lanzadera', 'Lanzadera no disponible', 'El módulo de descenso no está a bordo en esta versión.');
    it.run();
    const p = planetas.porId(museo);
    const b = [...document.querySelectorAll('#pBtns .extra button')].find(x => p && x.textContent.trim().toLowerCase().startsWith(p.nombre.toLowerCase()));
    b?.click();
  };

  /* ---------- modos a pantalla completa (para los módulos nuevos: paseo, superficies…) ---------- */
  // M.modos.entrar(id, { crear, ambiente, botones, idDestino, lienzo = true, salirConEsc = true, botonSalir = true })
  //   crear({ canvas, contenedor, salir, calidad, audio, THREE }) → { start?, stop?, dispose? } (puede ser async)
  //   ambiente: id de M.audio.ambiente al entrar ('espacio', 'paseo', 'superficie:<museo>'…)
  //   botones: botones táctiles mientras dure el modo ([{ id, label, onPress, onRelease }])
  // Devuelve una promesa que se resuelve al volver a la nave. La nave deja de renderizar mientras tanto.
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const ponerModo = (m, id) => { const f = N.mode || N.setMode || M.setMode; if (typeof f === 'function') f(m, id); else bus.emit('mode', { mode: m, id, prev: modos.actual }); };
  const fundido = async v => { const f = $('fade'); if (f) { f.style.opacity = v; await wait(600); } };
  modos.entrar = (id, op = {}) => new Promise(async (resolver, rechazar) => {
    if (modos.actual !== 'nave') return rechazar(new Error('ya hay un modo abierto: ' + modos.actual));
    const sala = N.lastRoom?.id;
    await fundido(1);
    if (document.pointerLockElement) document.exitPointerLock();
    N.setAway?.(true); M.movil?.setEnabled?.(!!op.botones); if (op.botones) M.movil?.setButtons?.(op.botones);
    const muteAntes = (() => { try { return AudioNave.getState().muted; } catch { return true; } })();
    ponerModo(id, op.idDestino ?? null);
    if (op.ambiente) setTimeout(() => audio.ambiente(op.ambiente), 60);
    const wrap = document.createElement('div'); wrap.className = 'mk-modo'; wrap.dataset.modo = id;
    wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000';
    // lienzo: false si el módulo crea su propio canvas dentro de `contenedor`
    const canvas = op.lienzo === false ? null : document.createElement('canvas');
    if (canvas) { canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; wrap.appendChild(canvas); }
    document.body.appendChild(wrap);
    let inst = null, fuera = false;
    const onKey = e => { if (e.code === 'Escape' && op.salirConEsc !== false) { e.stopPropagation(); salir(); } };
    const salir = async () => {
      if (fuera) return; fuera = true;
      removeEventListener('keydown', onKey, true);
      await fundido(1);
      try { inst?.stop?.(); } catch (e) { console.warn(e); }
      try { await inst?.dispose?.(); } catch (e) { console.warn(e); }
      wrap.remove(); N.setAway?.(false);
      M.movil?.setButtons?.([{ id: 'act', label: 'Usar', onPress: () => N.useNearest?.() }]); M.movil?.setEnabled?.(true);
      try { if (!muteAntes) AudioNave.setMuted(false); } catch { /* sin audio */ }
      ponerModo('nave', sala);
      await fundido(0); N.lock?.();
      resolver();
    };
    addEventListener('keydown', onKey, true);
    if (op.botonSalir !== false) {
      const b = document.createElement('button'); b.className = 'btn ghost mk-salir'; b.type = 'button'; b.textContent = '⟵ Volver a la nave';
      b.style.cssText = 'position:absolute;z-index:2;top:calc(14px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));background:var(--panel)';
      b.onclick = salir; wrap.appendChild(b);
    }
    try {
      inst = await op.crear({ canvas, contenedor: wrap, salir, calidad: calidad(), audio, THREE: M.THREE });
      inst?.start?.();
      bus.emit('modeready', { mode: id, id: op.idDestino ?? null, instancia: inst || null });
    } catch (e) {
      console.warn('modo', id, e); fuera = true; removeEventListener('keydown', onKey, true);
      wrap.remove(); N.setAway?.(false); M.movil?.setEnabled?.(true); ponerModo('nave', sala);
      await fundido(0); M.showPanel('Sistemas', 'No se pudo abrir', 'Este módulo no ha respondido. Inténtalo más tarde.');
      return rechazar(e);
    }
    await fundido(0);
  });

  /* ---------- ¿hay otra interfaz encima de la nave? ---------- */
  const visible = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';
  const hayModal = () => modos.actual !== 'nave' || visible($('panel')) || visible($('pause')) || visible($('start'))
    || !!N.modules?.bitacora?.reader?.isOpen || !!N.modules?.kallax?.isOpen || !!N.modules?.libreria?.abierto
    || !!M.player?.seated || !!N.modules?.mapa?.isExpanded?.()
    || [...document.querySelectorAll('[aria-modal="true"]')].some(visible);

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
    descender, irASala: id => N.goRoom?.(id),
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
  const destino = window.MALKEVNIA_DESTINO || leerDestino();
  const rotulo = rotuloDestino(destino, planetas);
  if (rotulo && $('go')) { $('go').textContent = 'EMBARCAR · ' + rotulo.toUpperCase(); }
  const cumplir = async () => {
    await new Promise(r => setTimeout(r, 250));
    try {
      if (destino.sala) {
        if (N.goRoom) N.goRoom(destino.sala);
        else { const sp = (N.layout || M.layout)?.rooms?.find(r => r.id === destino.sala)?.spawn; if (sp) M.teleport(sp.x, sp.z, sp.yaw); }
      }
      else if (destino.modo === 'universo') { const p = destino.planeta; M.openUniverse(planetas.porId(p)?.universo || p || undefined); }
      else if (destino.modo === 'vuelo') N.interact?.find(i => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run();
      else if (destino.museo) descender(planetas.porId(destino.museo)?.museo || destino.museo);
      else if (destino.plano) N.modules?.mapa?.expand?.();
    } catch (e) { console.warn('destino', e); }
  };
  if (!destino.vacio) { if ($('start')?.hidden) cumplir(); else bus.once('start', cumplir); }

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
    carga.paso(ext.id, ext.nombre);
    try {
      const url = new URL(ext.entrada, import.meta.url).href;
      const mod = await Promise.race([import(url), new Promise((_, rej) => setTimeout(() => rej(new Error('tiempo agotado')), ext.espera || 15000))]);
      const fn = mod.default || mod.montar || mod.init;
      if (typeof fn !== 'function') throw new Error('sin función de montaje');
      const h = await fn(MN, N);
      (M.extensiones ||= {})[ext.id] = h || true;
      ok.push(ext.id); carga.estado(ext.id, 'listo');
    } catch (e) { console.warn('extensión', ext.id, e); fallos.push(ext.id); carga.estado(ext.id, 'error'); }
  };
  // no bloquea el arranque de la nave: las extensiones se montan en paralelo y avisan al terminar
  Promise.allSettled(EXTENSIONES.map(cargar)).then(() => {
    const todos = [...new Set([...(M.failed || []), ...fallos])];
    carga.terminar();
    carga.texto(todos.length ? `Sistemas en línea, salvo: ${todos.join(', ')}` : 'Todos los sistemas en línea');
    bus.emit('loaded', { ok, fallos: todos, version: VERSION });
  });

  console.info(`[Malkevnia] capa unificada ${VERSION} · ${EXTENSIONES.length} extensiones`);
  return { version: VERSION };
}

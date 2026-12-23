// La Malkevnia · «Tripulación en línea» (multijugador, beta) como extensión de la nave.
//
// Apagada por defecto: solo se activa con ?mj=<ws://… o wss://…> en la URL o con
// localStorage['malkevnia.mj.url']. Sin eso no abre red ni toca el DOM, salvo el
// interruptor del menú de pausa si la capa unificada ofrece M.pausa.seccion.
// ?mj=off la apaga en esa carga aunque haya una dirección guardada.
//
//   import montar from './unificada/multijugador.js';
//   const { dispose } = await montar(window.Malkevnia);
//
// Solo usa la API pública de la nave (window.Malkevnia) y sus eventos
// (malkevnia:start, malkevnia:room, malkevnia:mode, malkevnia:pause). Lo de la capa
// unificada (M.hud, M.pausa, M.bus, M.i18n, M.modos) y el mapa v2 (M.modules.mapa)
// va siempre con ?. El cliente y los avatares son los de modulos/multijugador/.
//
// Coordenadas: las de la nave tal cual (metros; todas las salas comparten el plano).
// La nave mira a −Z con yaw 0 y el multijugador a +Z, así que se envía
// player.yaw + π: los avatares van sin yawOffset y el mapa con −π.

const CLAVE_URL = 'malkevnia.mj.url';
const CLAVE_NOMBRE = 'malkevnia.mj.nombre';
const CLAVE_CAPITAN = 'malkevnia.mj.clave';
const GIRO = Math.PI;                          // yaw de la nave + GIRO = yaw del multijugador
const SALA_RE = /^[a-z0-9][a-z0-9-]{0,23}$/;   // lo que acepta el servidor
const MAPA_CADA = 0.066;                       // s entre actualizaciones del mapa (~15 Hz)
const REFERENCIAS = ['#help', '#joy', '.cm-ghost'];   // la píldora suelta va encima del primero visible
const ESTADO_BUS = { connecting: 'conectando', online: 'en-linea', reconnecting: 'reconectando', closed: 'sin-conexion', apagado: 'sin-conexion' };
const FUERA = { universo: 'Viajando por el universo', vuelo: 'En vuelo libre', superficie: 'En la superficie de un planeta', paseo: 'De paseo por el casco', fuera: 'Fuera de la nave' };

/* ---------- utilidades ---------- */

const almacen = {
  leer(k) { try { return localStorage.getItem(k); } catch { return null; } },
  guardar(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  borrar(k) { try { localStorage.removeItem(k); } catch { /* sin almacenamiento */ } },
};

/** ws:// o wss:// absoluta (acepta http(s):// y rutas que empiezan por /). */
function normalizarUrl(txt) {
  const s = String(txt ?? '').trim();
  if (!s || (!/^(wss?|https?):\/\//i.test(s) && !s.startsWith('/'))) return null;
  try {
    const u = new URL(s, location.href);
    if (u.protocol === 'http:') u.protocol = 'ws:';
    else if (u.protocol === 'https:') u.protocol = 'wss:';
    return u.protocol === 'ws:' || u.protocol === 'wss:' ? u.href : null;
  } catch { return null; }
}

function urlActiva() {
  let p = null;
  try { p = new URLSearchParams(location.search).get('mj'); } catch { /* sin URL */ }
  if (p !== null) {
    if (/^\s*(0|off|no|false)\s*$/i.test(p)) return null;
    const u = normalizarUrl(p);
    if (u) return u;
    console.warn('[multijugador] ?mj no es una dirección ws:// o wss:// válida:', p);
  }
  return normalizarUrl(almacen.leer(CLAVE_URL));
}

function recargarSinParametro() {
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('mj')) { u.searchParams.delete('mj'); location.replace(u.href); return; }
  } catch { /* recarga normal */ }
  location.reload();
}

/** Como el servidor: sin controles ni invisibles, espacios simples, 20 caracteres. */
function limpiarNombre(txt) {
  const s = String(txt ?? '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f­​-‏‪-‮⁠-⁯﻿]/g, '')
    .replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 20).join('').trim();
}

const hex = (n) => `#${(Number(n) >>> 0 & 0xffffff).toString(16).padStart(6, '0')}`;
const esTactil = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches);

function salaEn(M, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (const [id, r] of Object.entries(M.rooms || {})) {   // mismo orden que la nave: el pasillo gana en las puertas
    if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1 && SALA_RE.test(id)) return id;
  }
  return null;
}

function salaDeModo(m) {
  const s = String(m).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '').slice(0, 24);
  return SALA_RE.test(s) ? s : 'fuera';
}

function modoActual(M) {
  const a = M.modos?.actual;
  const id = typeof a === 'string' ? a : a?.id;
  return typeof id === 'string' && id ? id : 'nave';
}

function yaEmbarcado() {
  const s = document.getElementById('start');
  return !s || s.hidden || getComputedStyle(s).display === 'none';
}

/** Textos en español; pasan por M.i18n si existe. */
function textos(M) {
  return (clave, porDefecto, vars) => {
    let s;
    try { s = M.i18n?.t?.(`mj.${clave}`, porDefecto, vars); } catch { /* sin i18n */ }
    if (typeof s !== 'string' || !s) s = porDefecto;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
  };
}

/** Nodo DOM. Los textos van siempre como texto (los nombres los escriben otros visitantes). */
function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  for (const h of hijos) if (h != null && h !== false) n.append(h);
  return n;
}

const CSS = `
.mj-pildora{appearance:none;display:inline-flex;align-items:center;gap:8px;box-sizing:border-box;max-width:calc(100vw - 32px);margin:0;padding:6px 12px 6px 10px;
  background:var(--panel,rgba(18,12,36,.72));border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;color:var(--text,#e9e2ff);
  font:500 11px/1.25 "JetBrains Mono",ui-monospace,monospace;letter-spacing:.04em;white-space:nowrap;cursor:pointer;pointer-events:auto;
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);-webkit-tap-highlight-color:transparent}
.mj-pildora.mj-suelta{position:fixed;z-index:5;left:max(16px,env(safe-area-inset-left,0px));bottom:calc(58px + env(safe-area-inset-bottom,0px))}
.mj-pildora:hover{border-color:var(--accent,#b59bff)}
.mj-pildora:focus-visible,.mj-boton:focus-visible,.mj-btn:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
.mj-pildora .mj-txt{overflow:hidden;text-overflow:ellipsis}
.mj-pildora kbd{font:inherit;font-size:10px;padding:0 5px;border:1px solid var(--line,rgba(170,140,255,.28));border-radius:4px;color:var(--muted,#a99cd6)}
.mj-punto{flex:none;width:7px;height:7px;border-radius:50%;background:var(--muted,#a99cd6);opacity:.7}
[data-estado="en-linea"] .mj-punto{background:#6affc8;opacity:1;box-shadow:0 0 6px rgba(106,255,200,.6)}
[data-estado="conectando"] .mj-punto,[data-estado="reconectando"] .mj-punto{background:#ffc27a;opacity:1;animation:mj-latido 1.4s ease-in-out infinite}
@keyframes mj-latido{50%{opacity:.3}}
.mj-lista{position:fixed;z-index:6;box-sizing:border-box;width:max-content;min-width:230px;max-width:min(320px,calc(100vw - 32px));max-height:min(60vh,420px);overflow:auto;
  padding:12px 14px;background:rgba(18,12,36,.92);border:1px solid var(--line,rgba(170,140,255,.28));border-radius:12px;color:var(--text,#e9e2ff);
  font:400 13px/1.45 var(--f-body,"Exo 2",system-ui,sans-serif);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 12px 40px rgba(0,0,0,.45)}
.mj-lista h3{margin:0;font:600 10px/1.5 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);letter-spacing:.22em;text-transform:uppercase;color:var(--muted,#a99cd6)}
.mj-lista .mj-estado{margin:0 0 6px;font:500 11px/1.5 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--glow,#7fd6ff)}
.mj-sala{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:6px 0 2px;border-top:1px solid rgba(170,140,255,.14)}
.mj-sala b{font-weight:600}
.mj-sala .mj-n{font:500 11px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:var(--muted,#a99cd6)}
.mj-nombres{list-style:none;margin:0 0 4px;padding:0}
.mj-nombres li{display:flex;align-items:center;gap:7px;padding:1px 0;color:var(--muted,#a99cd6);overflow-wrap:anywhere}
.mj-nombres i{flex:none;width:7px;height:7px;border-radius:50%}
.mj-acciones{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.mj-boton{appearance:none;font:600 11px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);letter-spacing:.06em;color:var(--text,#e9e2ff);background:transparent;
  border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;padding:6px 12px;cursor:pointer}
.mj-boton:hover{border-color:var(--accent,#b59bff)}
.mj-aviso{margin:4px 0 0;font:500 12px/1.4 var(--f-mono,"JetBrains Mono",ui-monospace,monospace);color:#ffc27a}
.mj-aviso:empty{display:none}
.mj-velo{position:fixed;inset:0;z-index:45;display:grid;place-items:center;box-sizing:border-box;
  padding:16px max(16px,env(safe-area-inset-right,0px)) 16px max(16px,env(safe-area-inset-left,0px));
  background:radial-gradient(ellipse at 50% 40%,rgba(60,36,120,.4),rgba(7,5,15,.78) 70%)}
.mj-tarjeta{box-sizing:border-box;width:100%;max-width:420px;display:grid;gap:14px;margin:0;padding:22px;background:rgba(18,12,36,.9);
  border:1px solid var(--line,rgba(170,140,255,.28));border-radius:14px;color:var(--text,#e9e2ff);font:400 14px/1.5 var(--f-body,"Exo 2",system-ui,sans-serif);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:0 20px 60px rgba(0,0,0,.5)}
.mj-eb{font:600 10px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);letter-spacing:.24em;text-transform:uppercase;color:var(--muted,#a99cd6)}
.mj-tarjeta h2{margin:0;font:700 21px/1.2 var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);letter-spacing:.04em;text-wrap:balance}
.mj-tarjeta p{margin:0;color:var(--muted,#a99cd6);text-wrap:pretty}
.mj-campo{display:grid;gap:6px;font:600 10px var(--f-mono,"JetBrains Mono",ui-monospace,monospace);letter-spacing:.18em;text-transform:uppercase;color:var(--muted,#a99cd6)}
.mj-campo input{box-sizing:border-box;width:100%;font:400 16px var(--f-body,"Exo 2",system-ui,sans-serif);letter-spacing:normal;text-transform:none;color:var(--text,#e9e2ff);
  background:rgba(7,5,15,.6);border:1px solid var(--line,rgba(170,140,255,.28));border-radius:10px;padding:10px 12px}
.mj-campo input:focus{outline:none;border-color:var(--accent,#b59bff);box-shadow:0 0 0 3px rgba(181,155,255,.25)}
.mj-btn{appearance:none;font:700 13px var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:var(--void,#07050f);
  background:var(--accent,#b59bff);border:0;border-radius:999px;padding:12px 22px;cursor:pointer;box-shadow:0 0 20px rgba(181,155,255,.4)}
.mj-btn.mj-fantasma{background:transparent;color:var(--text,#e9e2ff);border:1px solid var(--line,rgba(170,140,255,.28));box-shadow:none;letter-spacing:.08em}
.mj-ajustes{display:grid;gap:10px;font:400 14px/1.5 var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--text,#e9e2ff)}
.mj-interruptor{display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:600}
.mj-interruptor input{appearance:none;flex:none;position:relative;width:38px;height:22px;margin:0;border-radius:999px;background:rgba(7,5,15,.6);
  border:1px solid var(--line,rgba(170,140,255,.28));cursor:pointer;transition:background .2s,border-color .2s}
.mj-interruptor input::after{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:var(--muted,#a99cd6);transition:transform .2s,background .2s}
.mj-interruptor input:checked{background:rgba(181,155,255,.35);border-color:var(--accent,#b59bff)}
.mj-interruptor input:checked::after{transform:translateX(16px);background:var(--accent,#b59bff)}
.mj-interruptor input:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
.mj-nota{margin:0;font-size:13px;color:var(--muted,#a99cd6)}
.mj-nota:empty{display:none}
.mj-fila{display:flex;flex-wrap:wrap;gap:8px}
@media (prefers-reduced-motion:reduce){.mj-punto{animation:none!important}.mj-interruptor input,.mj-interruptor input::after{transition:none}}
`;

let usosEstilo = 0;
function usarEstilos() {
  if (usosEstilo++ === 0 && !document.getElementById('mj-estilos')) {
    document.head.append(el('style', { id: 'mj-estilos', text: CSS }));
  }
  let suelto = false;
  return () => {
    if (suelto) return;
    suelto = true;
    if (--usosEstilo === 0) document.getElementById('mj-estilos')?.remove();
  };
}

async function cargarCliente() {
  // modulos/ vive junto a la página (como en integracion.js); si no, junto a unificada/
  const bases = [...new Set([
    new URL('modulos/multijugador/', document.baseURI).href,
    new URL('../modulos/multijugador/', import.meta.url).href,
  ])];
  let fallo = null;
  for (const base of bases) {
    try {
      const [red, av] = await Promise.all([import(`${base}multijugador.js`), import(`${base}avatares.js`)]);
      if (typeof red.connect !== 'function' || typeof av.createAvatarLayer !== 'function') throw new Error(`cliente incompleto en ${base}`);
      return {
        connect: red.connect,
        createAvatarLayer: av.createAvatarLayer,
        avatarColor: av.avatarColor ?? ((p) => (p?.captain ? 0xffd59a : av.colorFor?.(p?.id) ?? 0xb59bff)),
      };
    } catch (e) { fallo = e; }
  }
  throw new Error(`multijugador: no se pudo cargar el cliente (${fallo?.message ?? fallo})`);
}

/* ---------- punto de montaje ---------- */

export default async function montar(M) {
  if (!M || typeof document === 'undefined') return { dispose() {} };
  const t = textos(M);
  const url = urlActiva();
  const ajustes = crearAjustes(M, t, url);     // null si no hay menú de pausa unificado
  if (!url) return { dispose() { ajustes?.quitar(); } };
  if (typeof M.onFrame !== 'function' || !M.scene || !M.THREE || !M.player) {
    ajustes?.quitar();
    throw new Error('multijugador: falta la API de la nave (onFrame, scene, THREE, player)');
  }

  let cliente;
  try { cliente = await cargarCliente(); } catch (e) { ajustes?.quitar(); throw e; }

  // pagehide cierra la sesión; si la página vuelve de la caché de historial, se abre otra
  let sesion = null;
  let cerrado = false;
  const alOcultar = () => { sesion?.dispose(); sesion = null; };
  const alMostrar = (e) => { if (e.persisted && !sesion && !cerrado) sesion = crearSesion(M, t, url, cliente, ajustes); };
  addEventListener('pagehide', alOcultar);
  addEventListener('pageshow', alMostrar);
  const dispose = () => {
    if (cerrado) return;
    cerrado = true;
    removeEventListener('pagehide', alOcultar);
    removeEventListener('pageshow', alMostrar);
    alOcultar();
    ajustes?.quitar();
  };
  try { sesion = crearSesion(M, t, url, cliente, ajustes); } catch (e) { dispose(); throw e; }
  return { dispose };
}

/* ---------- interruptor del menú de pausa (solo con M.pausa) ---------- */

function crearAjustes(M, t, urlActual) {
  const añadir = M?.pausa?.seccion ?? M?.pausa?.añadirSeccion;
  if (typeof añadir !== 'function') return null;
  const soltarEstilos = usarEstilos();
  const uid = Math.random().toString(36).slice(2, 8);
  const sw = el('input', { type: 'checkbox', role: 'switch', id: `mj-sw-${uid}` });
  sw.checked = !!urlActual;
  const campo = el('input', { type: 'url', id: `mj-url-${uid}`, inputmode: 'url', placeholder: 'wss://malkevnia.com/mj/ws', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' });
  campo.value = urlActual ?? normalizarUrl(almacen.leer(CLAVE_URL)) ?? '';
  const aviso = el('p', { class: 'mj-aviso', role: 'status' });
  const linea = el('p', { class: 'mj-nota' });
  const guardarBtn = el('button', { type: 'button', class: 'mj-boton', text: t('ajustes.guardar', 'Guardar y recargar') });
  const nombreBtn = el('button', { type: 'button', class: 'mj-boton', hidden: true, text: t('ajustes.nombre', 'Cambiar nombre') });
  let alCambiarNombre = null;

  const guardar = () => {
    const u = normalizarUrl(campo.value);
    if (!u) {
      aviso.textContent = t('ajustes.urlMala', 'Escribe la dirección del servidor: ws://… o wss://…');
      sw.checked = !!urlActual;
      campo.focus();
      return;
    }
    if (!almacen.guardar(CLAVE_URL, u)) {
      aviso.textContent = t('ajustes.sinAlmacen', 'Este navegador no deja guardar ajustes.');
      sw.checked = !!urlActual;
      return;
    }
    aviso.textContent = t('ajustes.recargando', 'Guardado. Recargando la nave…');
    recargarSinParametro();
  };
  sw.addEventListener('change', () => {
    if (sw.checked) { guardar(); return; }
    almacen.borrar(CLAVE_URL);
    if (urlActual) { aviso.textContent = t('ajustes.apagando', 'Apagado. Recargando la nave…'); recargarSinParametro(); }
  });
  guardarBtn.addEventListener('click', guardar);
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); guardar(); } });
  nombreBtn.addEventListener('click', () => alCambiarNombre?.());

  const caja = el('div', { class: 'mj-ajustes', 'data-mj': 'ajustes' },
    el('label', { class: 'mj-interruptor' }, sw, el('span', { text: t('ajustes.interruptor', 'Tripulación en línea (beta)') })),
    el('p', { class: 'mj-nota', text: t('ajustes.nota', 'Ve a otros viajeros recorriendo la nave en tiempo real. Necesita un servidor multijugador.') }),
    el('label', { class: 'mj-campo' }, t('ajustes.servidor', 'Servidor'), campo),
    el('div', { class: 'mj-fila' }, guardarBtn, nombreBtn),
    linea, aviso);

  let quitar = null;
  try {
    const r = añadir.call(M.pausa, t('ajustes.titulo', 'Multijugador'), caja);
    if (typeof r === 'function') quitar = r;
    else if (typeof r?.quitar === 'function') quitar = () => r.quitar();
    else if (typeof r?.remove === 'function' && r !== caja) quitar = () => r.remove();
  } catch (e) {
    console.warn('[multijugador] menú de pausa', e);
    soltarEstilos();
    return null;
  }
  return {
    estado(texto) { linea.textContent = texto || ''; },
    enlazar(fn) { alCambiarNombre = fn; nombreBtn.hidden = !fn; },
    quitar() {
      try { quitar?.(); } catch { /* ya no está */ }
      caja.remove();
      soltarEstilos();
    },
  };
}

/* ---------- sesión: conexión, avatares, píldora, lista y panel del nombre ---------- */

function crearSesion(M, t, url, cliente, ajustes) {
  const P = M.player;
  const tactil = esTactil();
  const soltarEstilos = usarEstilos();
  const bajas = [];
  const escuchar = (obj, tipo, fn, op) => { obj.addEventListener(tipo, fn, op); bajas.push(() => obj.removeEventListener(tipo, fn, op)); };
  const ahora = () => performance.now();
  const elMapa = () => M.modules?.mapa ?? window.__mapa ?? null;

  let mj = null;              // cliente de red (null: sin conectar)
  let capa = null;            // capa de avatares
  let estado = 'apagado';     // 'apagado' o el del cliente: connecting | online | reconnecting | closed
  let recuentos = {};
  let otros = [];             // los demás de mi sala (onPlayers)
  let aviso = '';
  let embarcado = false;
  let cerrada = false;
  let sala = salaEn(M, P.x, P.z) ?? 'puente';
  let modo = modoActual(M);
  let conUniverso = !!document.getElementById('uniWrap');
  let pausaEvento = null;
  let silencio = 0;           // sin avisos de llegadas justo después de conectar o cambiar de sala
  let saludado = false;
  let ultimoBus = '';
  let ultimosVisitantes = 0;
  let pildora = null, txtPildora = null, quitarPildora = null, ro = null;
  let lista = null, soltarLista = null;
  let panel = null, cerrarPanel = null;

  const fuera = () => (modo !== 'nave' && modo !== 'xr' ? modo : conUniverso ? 'universo' : null);
  const salaRemota = () => { const f = fuera(); return f ? salaDeModo(f) : sala; };
  const nombreSala = (id) => M.rooms?.[id]?.name ?? t(`sala.${id}`, FUERA[id] ?? id);
  const aBordo = () => (estado === 'online' ? Math.max(1, Object.values(recuentos).reduce((a, n) => a + (Number(n) || 0), 0)) : 0);
  const pausado = () => pausaEvento ?? !!(document.getElementById('pause') && !document.getElementById('pause').hidden);
  const toast = (texto) => { try { M.hud?.toast?.(texto, { ms: 3500 }); } catch { /* sin HUD */ } };
  const emitir = (nombre, detalle) => { try { M.bus?.emit?.(nombre, detalle); } catch (e) { console.warn('[multijugador] bus', e); } };

  /* --- estado visible --- */

  function textoEstado() {
    switch (estado) {
      case 'connecting': return t('estado.conectando', 'Conectando…');
      case 'online': return t('estado.enLinea', 'En línea · {n} a bordo', { n: aBordo() });
      case 'reconnecting': return t('estado.reconectando', 'Reconectando…');
      case 'closed': return t('estado.sinConexion', 'Sin conexión');
      default: return t('estado.apagado', 'Tripulación · sin conectar');
    }
  }

  function notificar() {
    const texto = textoEstado();
    if (pildora) {
      pildora.dataset.estado = estado === 'apagado' ? 'apagado' : ESTADO_BUS[estado];
      txtPildora.textContent = texto;
      const pista = t('pildora.pista', 'ver quién hay a bordo');
      pildora.title = `${texto} · ${pista}${tactil ? '' : ' (Tab)'}`;
      pildora.setAttribute('aria-label', `${t('pildora.nombre', 'Tripulación en línea')}: ${texto}. ${pista}`);
    }
    ajustes?.estado(embarcado ? texto : '');
    pintarLista();
    const detalle = { estado: ESTADO_BUS[estado], aBordo: aBordo() };
    const clave = `${detalle.estado}|${detalle.aBordo}`;
    if (clave !== ultimoBus) { ultimoBus = clave; emitir('mj', detalle); }
  }

  // mapa v2: recuento por sala sin contar al jugador local (v1 no tiene el método)
  function pushCounts() {
    const mapa = elMapa();
    if (typeof mapa?.setRoomCounts !== 'function') return;
    const enLinea = estado === 'online' && mj;
    try { mapa.setRoomCounts(enLinea ? recuentos : {}, { self: enLinea ? mj.room : null }); } catch (e) { console.warn('[multijugador] mapa', e); }
  }

  /* --- red --- */

  function conectar(nombre) {
    const viejo = mj;
    mj = null;
    try { viejo?.dispose(); } catch { /* ya cerrado */ }
    if (!capa) {
      capa = cliente.createAvatarLayer(M.THREE, M.scene, { yawOffset: 0 });
      capa.root.userData.module = true;        // que clearRoom() no se la lleve
    }
    recuentos = {};
    otros = [];
    aviso = '';
    silencio = ahora() + 2500;
    const clave = almacen.leer(CLAVE_CAPITAN) || undefined;
    const yo = cliente.connect(url, nombre, clave ? { room: salaRemota(), key: clave } : { room: salaRemota() });
    mj = yo;
    const mio = (fn) => (...a) => { if (mj === yo && !cerrada) fn(...a); };
    yo.onStatus(mio((s) => {
      estado = s;
      if (s === 'online') { aviso = ''; silencio = ahora() + 2500; } else recuentos = {};
      pushCounts();
      notificar();
    }));
    yo.onRooms(mio((c) => {
      recuentos = c && typeof c === 'object' ? c : {};
      pushCounts();
      notificar();
      if (estado === 'online' && !saludado && yo.name === nombre) {   // si el servidor lo cambió, llega el error 'name'
        saludado = true;
        toast(t('saludo', 'En línea como «{nombre}» · {n} a bordo', { nombre: yo.name, n: aBordo() }));
      }
    }));
    yo.onPlayers(mio((l) => {
      const nuevos = Array.isArray(l) ? l : [];
      if (ahora() > silencio) {
        const antes = new Set(otros.map((p) => p.id));
        for (const p of nuevos) if (!antes.has(p.id) && p.name) toast(t('llega', '{nombre} acaba de llegar', { nombre: `${p.captain ? '✦ ' : ''}${p.name}` }));
      }
      otros = nuevos;
      if (otros.length !== ultimosVisitantes) { ultimosVisitantes = otros.length; emitir('visitor', { count: otros.length }); }
      pintarLista();
    }));
    yo.onError(mio(errorRed));
  }

  function reconectar() {
    const nombre = limpiarNombre(almacen.leer(CLAVE_NOMBRE)) || mj?.name;
    if (nombre) conectar(nombre); else abrirPanel('nuevo');
  }

  function errorRed(code) {
    if (code === 'name') {
      // nombre reservado (o no válido): el servidor nos ha dado uno de Viajero-…; pedimos otro
      const pedido = limpiarNombre(almacen.leer(CLAVE_NOMBRE));
      almacen.borrar(CLAVE_NOMBRE);
      abrirPanel('reservado', pedido);
      return;
    }
    const textosError = {
      full: t('error.lleno', 'La nave está completa. Lo intentamos de nuevo en un momento.'),
      ip: t('error.ip', 'Hay demasiadas pestañas de la nave abiertas desde tu conexión.'),
      rate: t('error.ritmo', 'El servidor cortó la conexión por exceso de mensajes.'),
      protocol: t('error.protocolo', 'Esta versión de la nave no es compatible con el servidor.'),
    };
    if (!textosError[code]) return;              // socket, connect, room: ya lo cuenta el estado
    aviso = textosError[code];
    toast(aviso);
    notificar();
  }

  function enviarSala() {
    const s = salaRemota();
    if (mj && mj.room !== s) { mj.setRoom(s); silencio = ahora() + 2500; }
    pintarLista();
  }

  /* --- cada frame: mi pose, los avatares y el mapa --- */

  let ux = P.x, uz = P.z, tMapa = 0, mapaVacio = true, fallos = 0;
  const offFrame = M.onFrame((tiempo, dt) => {
    if (!mj || cerrada) return;
    try {
      const paso = Math.max(dt || 0, 1e-3);
      const v = Math.hypot(P.x - ux, P.z - uz) / paso;
      ux = P.x; uz = P.z;
      // solo mientras se juega en la nave y la pestaña se ve
      if (embarcado && !document.hidden && !fuera()) {
        // por la velocidad real (> 20 m/s es un teletransporte); player.moving ayuda al rozar una pared
        const anda = v < 20 && (v > 0.25 || (P.moving === true && v > 0.05));
        mj.sendPose({ x: P.x, y: 0, z: P.z, yaw: P.yaw + GIRO, anim: anda ? 'walk' : P.seated ? 'sit' : 'idle' });
      }
      const demas = mj.sample();
      if (demas.length || capa.count) capa.update(demas, dt);
      if ((tMapa += paso) >= MAPA_CADA) {
        tMapa = 0;
        const mapa = elMapa();
        if (typeof mapa?.setOthers === 'function' && (demas.length || !mapaVacio)) {
          mapa.setOthers(demas.map((p) => ({ id: p.id, name: p.name, captain: p.captain, x: p.x, z: p.z, yaw: p.yaw, color: cliente.avatarColor(p) })), { yawOffset: -GIRO });
          mapaVacio = !demas.length;
        }
      }
    } catch (e) { if (fallos++ < 3) console.warn('[multijugador]', e); }
  });

  /* --- píldora del HUD --- */

  function crearPildora() {
    pildora = el('button', { type: 'button', class: 'mj-pildora', 'data-mj': 'pildora', 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
    txtPildora = el('span', { class: 'mj-txt' });
    pildora.append(el('i', { class: 'mj-punto', 'aria-hidden': 'true' }), txtPildora);
    if (!tactil) pildora.append(el('kbd', { 'aria-hidden': 'true', text: 'Tab' }));
    pildora.addEventListener('click', () => { if (!mj && estado === 'apagado') abrirPanel('nuevo'); else alternarLista(); });
    if (typeof M.hud?.pildora === 'function') {
      try { const r = M.hud.pildora('mj', pildora); if (typeof r === 'function') quitarPildora = r; } catch (e) { console.warn('[multijugador] HUD', e); }
    }
    if (quitarPildora || pildora.isConnected) return;
    // sin hueco en el HUD: abajo a la izquierda, encima de la ayuda (o del joystick)
    pildora.classList.add('mj-suelta');
    document.body.append(pildora);
    if (typeof ResizeObserver === 'function') ro = new ResizeObserver(() => colocar());
    colocar();
    escuchar(window, 'resize', colocar);
    escuchar(window, 'malkevnia:modules', colocar);
    setTimeout(colocar, 0);
    setTimeout(colocar, 800);
  }

  const vigilados = new WeakSet();
  function colocar() {
    if (!pildora?.classList.contains('mj-suelta')) return;
    let ref = null;
    for (const sel of REFERENCIAS) {
      const n = document.querySelector(sel);
      if (!n) continue;
      if (ro && !vigilados.has(n)) { vigilados.add(n); ro.observe(n); }
      if (!ref && n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden') ref = n;
    }
    if (ref) {
      const r = ref.getBoundingClientRect();
      pildora.style.left = `${Math.round(r.left)}px`;
      pildora.style.bottom = `${Math.round(innerHeight - r.top + 8)}px`;
    } else {
      pildora.style.left = '';
      pildora.style.bottom = '';
    }
    colocarLista();
  }

  /* --- lista de la tripulación (al pulsar la píldora o con Tab) --- */

  function alternarLista() { if (lista) cerrarLista(); else abrirLista(); }

  function abrirLista() {
    if (lista || !pildora) return;
    lista = el('div', { class: 'mj-lista', 'data-mj': 'lista', role: 'dialog', 'aria-label': t('lista.titulo', 'Tripulación a bordo') });
    document.body.append(lista);
    pildora.setAttribute('aria-expanded', 'true');
    pintarLista();
    const fueraDe = (e) => { if (!lista?.contains(e.target) && !pildora?.contains(e.target)) cerrarLista(); };
    const tecla = (e) => { if (e.key === 'Escape' && !document.pointerLockElement) cerrarLista(); };
    document.addEventListener('pointerdown', fueraDe, true);
    document.addEventListener('keydown', tecla);
    soltarLista = () => { document.removeEventListener('pointerdown', fueraDe, true); document.removeEventListener('keydown', tecla); };
  }

  function cerrarLista() {
    if (!lista) return;
    soltarLista?.();
    soltarLista = null;
    lista.remove();
    lista = null;
    pildora?.setAttribute('aria-expanded', 'false');
  }

  function colocarLista() {
    if (!lista || !pildora) return;
    const r = pildora.getBoundingClientRect();
    lista.style.left = `${Math.max(8, Math.round(r.left))}px`;
    if (r.top > innerHeight / 2) { lista.style.bottom = `${Math.round(innerHeight - r.top + 8)}px`; lista.style.top = ''; }
    else { lista.style.top = `${Math.round(r.bottom + 8)}px`; lista.style.bottom = ''; }
  }

  function persona(p, yo) {
    const punto = el('i', { 'aria-hidden': 'true' });
    punto.style.background = hex(cliente.avatarColor(p));
    const nombre = `${p.captain ? '✦ ' : ''}${p.name || '…'}${yo ? t('lista.tu', ' (tú)') : ''}`;
    return el('li', {}, punto, el('span', { text: nombre }));
  }

  function boton(texto, fn) {
    const b = el('button', { type: 'button', class: 'mj-boton', text: texto });
    b.addEventListener('click', fn);
    return b;
  }

  function pintarLista() {
    if (!lista) return;
    const hijos = [el('h3', { text: t('lista.titulo', 'Tripulación a bordo') }), el('p', { class: 'mj-estado', text: textoEstado() })];
    if (aviso) hijos.push(el('p', { class: 'mj-aviso', text: aviso }));
    if (estado === 'online' && mj) {
      const orden = Object.keys(M.rooms || {});
      const rango = (id) => (id === mj.room ? -1 : orden.includes(id) ? orden.indexOf(id) : orden.length);
      const ids = Object.keys(recuentos).filter((id) => Number(recuentos[id]) > 0 && id !== mj.room).sort((a, b) => rango(a) - rango(b));
      ids.unshift(mj.room);
      for (const id of ids) {
        const aqui = id === mj.room;
        const n = Math.max(aqui ? 1 + otros.length : 0, Number(recuentos[id]) || 0);
        hijos.push(el('div', { class: 'mj-sala', 'data-sala': id },
          el('b', { text: `${nombreSala(id)}${aqui ? t('lista.aqui', ' · aquí') : ''}` }),
          el('span', { class: 'mj-n', text: String(n) })));
        if (aqui) hijos.push(el('ul', { class: 'mj-nombres' }, persona({ id: mj.id, name: mj.name, captain: mj.captain }, true), ...otros.map((p) => persona(p, false))));
      }
    } else if (!mj) {
      hijos.push(el('p', { class: 'mj-nota', text: t('lista.apagado', 'Conéctate para ver a los demás viajeros y que ellos te vean a ti.') }));
    }
    const acciones = el('div', { class: 'mj-acciones' });
    if (!mj || estado === 'closed') acciones.append(boton(t('lista.conectar', 'Conectar'), () => { cerrarLista(); reconectar(); }));
    acciones.append(boton(t('lista.nombre', 'Cambiar nombre'), () => { cerrarLista(); abrirPanel(mj ? 'cambiar' : 'nuevo'); }));
    hijos.push(acciones);
    lista.replaceChildren(...hijos);
    colocarLista();
  }

  function teclaTab(e) {
    if (e.code !== 'Tab' || e.repeat || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || panel) return;
    if (!document.pointerLockElement) return;    // sin pointer lock, Tab sigue moviendo el foco
    e.preventDefault();
    alternarLista();
  }

  /* --- panel del nombre de viajero --- */

  function abrirPanel(motivo = 'nuevo', previo = '') {
    if (panel || cerrada) return;
    cerrarLista();
    const actual = limpiarNombre(almacen.leer(CLAVE_NOMBRE)) || mj?.name || '';
    const copia = {
      nuevo: {
        titulo: t('panel.titulo', '¿Cómo te llamas, viajero?'),
        texto: t('panel.texto', 'Hay más viajeros recorriendo la nave. Elige el nombre que verán sobre tu silueta; solo se guarda en este navegador.'),
        si: t('panel.entrar', 'Subir a bordo'),
        no: t('panel.ahoraNo', 'Ahora no'),
        valor: actual,
      },
      cambiar: {
        titulo: t('panel.tituloCambiar', 'Cambia tu nombre'),
        texto: t('panel.textoCambiar', 'Así te verán los demás viajeros. Al guardarlo vuelves a conectar con el nombre nuevo.'),
        si: t('panel.guardar', 'Guardar'),
        no: t('panel.cancelar', 'Cancelar'),
        valor: actual,
      },
      reservado: {
        titulo: t('panel.tituloReservado', 'Ese nombre está reservado'),
        texto: t('panel.textoReservado', '«{nombre}» está reservado al capitán. Elige otro nombre o, si eres tú, escribe la clave de capitán.', { nombre: previo || '…' }),
        si: t('panel.guardar', 'Guardar'),
        no: t('panel.seguirComo', 'Seguir como «{nombre}»', { nombre: mj?.name || 'Viajero' }),
        valor: previo,
      },
    }[motivo] ?? null;
    if (!copia) return;

    const uid = Math.random().toString(36).slice(2, 8);
    const entrada = el('input', { name: 'nombre', maxlength: 20, autocomplete: 'nickname', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', placeholder: t('panel.placeholder', 'Tu nombre de viajero') });
    entrada.value = copia.valor;
    const clave = motivo === 'reservado' ? el('input', { type: 'password', name: 'clave', autocomplete: 'off', spellcheck: 'false' }) : null;
    const avisoPanel = el('p', { class: 'mj-aviso', role: 'status', 'aria-live': 'polite' });
    const titulo = el('h2', { id: `mj-t-${uid}`, text: copia.titulo });
    const si = el('button', { type: 'submit', class: 'mj-btn', text: copia.si });
    const no = el('button', { type: 'button', class: 'mj-btn mj-fantasma', text: copia.no });
    const form = el('form', { class: 'mj-tarjeta', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titulo.id, novalidate: true },
      el('div', { class: 'mj-eb', text: t('panel.antetitulo', 'Tripulación en línea · beta') }),
      titulo,
      el('p', { text: copia.texto }),
      el('label', { class: 'mj-campo' }, t('panel.campo', 'Nombre de viajero'), entrada),
      clave && el('label', { class: 'mj-campo' }, t('panel.clave', 'Clave de capitán (opcional)'), clave),
      avisoPanel,
      el('div', { class: 'mj-acciones' }, si, no));
    panel = el('div', { class: 'mj-velo', 'data-mj': 'panel', 'data-motivo': motivo }, form);

    // UI propia: la nave deja de mover al jugador y suelta el ratón (salvo si ya está en pausa)
    const previoFoco = document.activeElement;
    const suspendido = embarcado && !pausado();
    if (suspendido) { try { M.suspend?.(); } catch (e) { console.warn(e); } }
    const sinLock = () => {          // EMBARCAR pide el pointer lock justo después de malkevnia:start
      if (!document.pointerLockElement) return;
      if (suspendido) { try { M.suspend?.(); } catch { /* nada */ } }
      try { document.exitPointerLock?.(); } catch { /* nada */ }
    };
    document.addEventListener('pointerlockchange', sinLock);
    document.body.append(panel);
    sinLock();
    requestAnimationFrame(() => { if (panel) { entrada.focus(); entrada.select(); } });

    cerrarPanel = () => {
      if (!panel) return;
      document.removeEventListener('pointerlockchange', sinLock);
      panel.remove();
      panel = null;
      cerrarPanel = null;
      if (suspendido) { try { M.resume?.(); } catch (e) { console.warn(e); } }
      if (previoFoco && previoFoco !== document.body && previoFoco.isConnected) { try { previoFoco.focus({ preventScroll: true }); } catch { /* nada */ } }
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = limpiarNombre(entrada.value);
      if (!nombre) { avisoPanel.textContent = t('panel.vacio', 'Escribe un nombre de hasta 20 caracteres.'); entrada.focus(); return; }
      const k = clave?.value.trim() ?? '';
      if (clave) { if (k) almacen.guardar(CLAVE_CAPITAN, k); else almacen.borrar(CLAVE_CAPITAN); }
      almacen.guardar(CLAVE_NOMBRE, nombre);   // sin almacenamiento vale solo para esta visita
      const igual = motivo === 'cambiar' && mj && nombre === mj.name;
      cerrarPanel();
      if (!igual) conectar(nombre);
    });
    no.addEventListener('click', () => {
      cerrarPanel();
      if (!mj) { estado = 'apagado'; notificar(); }
    });
    form.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); no.click(); } });
  }

  /* --- embarque y eventos de la nave --- */

  function embarcar() {
    if (embarcado || cerrada) return;
    embarcado = true;
    crearPildora();
    escuchar(window, 'keydown', teclaTab);
    const nombre = limpiarNombre(almacen.leer(CLAVE_NOMBRE));
    if (nombre) conectar(nombre); else abrirPanel('nuevo');
    notificar();
  }

  escuchar(window, 'malkevnia:start', embarcar);
  escuchar(window, 'malkevnia:room', (e) => {
    const id = e.detail?.id;
    if (typeof id === 'string' && SALA_RE.test(id)) { sala = id; enviarSala(); }
  });
  escuchar(window, 'malkevnia:mode', (e) => {
    const m = e.detail?.mode;
    modo = typeof m === 'string' && m ? m : 'nave';
    enviarSala();
  });
  escuchar(window, 'malkevnia:pause', (e) => { pausaEvento = !!e.detail?.paused; });
  // sin evento de modo (nave base): el universo se ve porque añade #uniWrap al body
  const mo = new MutationObserver(() => {
    const v = !!document.getElementById('uniWrap');
    if (v !== conUniverso) { conUniverso = v; enviarSala(); }
  });
  mo.observe(document.body, { childList: true });
  ajustes?.enlazar(() => abrirPanel(mj ? 'cambiar' : 'nuevo'));

  if (yaEmbarcado()) embarcar();

  return {
    dispose() {
      if (cerrada) return;
      cerrada = true;
      offFrame?.();
      for (const f of bajas.splice(0)) { try { f(); } catch { /* nada */ } }
      mo.disconnect();
      ro?.disconnect();
      cerrarPanel?.();
      cerrarLista();
      const viejo = mj;
      mj = null;
      try { viejo?.dispose(); } catch { /* ya cerrado */ }
      try { capa?.dispose(); } catch (e) { console.warn('[multijugador] avatares', e); }
      capa = null;
      try {
        const mapa = elMapa();
        mapa?.setOthers?.([], { yawOffset: -GIRO });
        mapa?.setRoomCounts?.({}, { self: null });
      } catch { /* mapa v1 */ }
      try { quitarPildora?.(); } catch { /* nada */ }
      pildora?.remove();
      pildora = null;
      ajustes?.estado('');
      ajustes?.enlazar(null);
      if (embarcado && ultimoBus !== 'sin-conexion|0') emitir('mj', { estado: 'sin-conexion', aBordo: 0 });
      soltarEstilos();
    },
  };
}

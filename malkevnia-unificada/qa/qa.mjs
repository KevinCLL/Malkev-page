#!/usr/bin/env node
// qa.mjs · Arnés de QA automático de La Malkevnia (escritorio y móvil) con Playwright + SwiftShader.
//
//   node qa.mjs <url> [--out dir] [--solo escritorio|movil] [--rapido]
//
// Solo se apoya en el contrato público de la nave: window.Malkevnia (teleport, openUniverse, showPanel,
// renderer, onFrame si existe), los ids del HUD (#room #mini #prompt #help #sound #go #panel #uniWrap),
// el evento malkevnia:modules y layout.json junto a index.html. Todo lo demás se descubre en marcha.
// Cada paso tiene su propio límite de tiempo y su try/catch: si algo falla se apunta y se sigue.

import { createRequire } from 'module';
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const VERSION_ARNES = '1.0.0';
const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/* ───────────────────────── línea de órdenes ───────────────────────── */
function uso(msg) {
  if (msg) console.error('Error: ' + msg + '\n');
  console.error('Uso: node qa.mjs <url> [--out dir] [--solo escritorio|movil] [--rapido]');
  process.exit(msg ? 2 : 0);
}
const opt = { url: null, out: null, solo: null, rapido: false };
{
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (x === '-h' || x === '--help' || x === '--ayuda') uso();
    else if (x === '--rapido' || x === '--rápido') opt.rapido = true;
    else if (x === '--out' || x === '--solo') { const v = a[++i]; if (!v || v.startsWith('--')) uso(`${x} necesita un valor`); opt[x.slice(2)] = v; }
    else if (x.startsWith('--out=')) opt.out = x.slice(6);
    else if (x.startsWith('--solo=')) opt.solo = x.slice(7);
    else if (x.startsWith('-')) uso('opción desconocida: ' + x);
    else if (!opt.url) opt.url = x;
    else uso('sobra el argumento: ' + x);
  }
  if (!opt.url) uso('falta la URL');
  // sin la cinemática de arranque (cada pasada es un navegador nuevo y saldría siempre)
  try { const u = new URL(opt.url); if (!u.searchParams.has('intro')) u.searchParams.set('intro', '0'); opt.url = u.href; } catch { uso('URL no válida: ' + opt.url); }
  if (opt.solo) {
    opt.solo = opt.solo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!['escritorio', 'movil'].includes(opt.solo)) uso('--solo admite «escritorio» o «movil»');
  }
}
// tiempos (ms). SwiftShader es lento: los límites son holgados a propósito.
const T = opt.rapido
  ? { malkevnia: 60e3, modulos: 45e3, go: 60e3, sala: 700, fps: 1000, modoAbre: 45e3, modoPinta: 15e3, perfil: 15 * 60e3 }
  : { malkevnia: 60e3, modulos: 90e3, go: 120e3, sala: 1500, fps: 2000, modoAbre: 60e3, modoPinta: 30e3, perfil: 25 * 60e3 };

const fechaHora = (d = new Date()) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`; };
const OUT = opt.out ? path.resolve(opt.out) : path.join(AQUI, 'out', fechaHora());
mkdirSync(OUT, { recursive: true });

const t00 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t00) / 1000).toFixed(1).padStart(6)} s]`, ...a);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const sinTildes = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const normaliza = (s) => sinTildes(s).toLowerCase().replace(/\s+/g, ' ').trim();
const slug = (s) => normaliza(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const seg = (ms) => (ms == null || !Number.isFinite(ms) ? '—' : (ms / 1000).toFixed(1).replace('.', ',') + ' s');
const dur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; };
const num = (v, d = 1) => (v == null || !Number.isFinite(v) ? '—' : v.toFixed(d).replace('.', ','));
process.on('unhandledRejection', (e) => log('  (rechazo no gestionado)', String(e?.message || e).split('\n')[0]));

/* ───────────────────────── PNG mínimo (para medir capturas) ───────────────────────── */
function decodificaPng(buf) {
  let pos = 8, w = 0, h = 0, prof = 0, tipo = 0, entrelazado = 0;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos), t = buf.toString('ascii', pos + 4, pos + 8), d = buf.subarray(pos + 8, pos + 8 + len);
    if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); prof = d[8]; tipo = d[9]; entrelazado = d[12]; }
    else if (t === 'IDAT') idat.push(d);
    else if (t === 'IEND') break;
    pos += 12 + len;
  }
  const bpp = { 0: 1, 2: 3, 4: 2, 6: 4 }[tipo];
  if (prof !== 8 || entrelazado || !bpp) throw new Error(`PNG no soportado (profundidad ${prof}, tipo ${tipo})`);
  const raw = zlib.inflateSync(Buffer.concat(idat)), linea = w * bpp, out = Buffer.alloc(h * linea);
  let prev = Buffer.alloc(linea);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (linea + 1)], src = raw.subarray(y * (linea + 1) + 1, (y + 1) * (linea + 1)), cur = out.subarray(y * linea, (y + 1) * linea);
    for (let i = 0; i < linea; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  return { w, h, bpp, data: out };
}
function muestras(img, fn) {
  const paso = Math.max(1, Math.floor(Math.sqrt((img.w * img.h) / 60000)));
  for (let y = 0; y < img.h; y += paso) for (let x = 0; x < img.w; x += paso) {
    const i = (y * img.w + x) * img.bpp, r = img.data[i], g = img.bpp >= 3 ? img.data[i + 1] : r, b = img.bpp >= 3 ? img.data[i + 2] : r;
    fn(r, g, b, i);
  }
}
function estadisticasPng(buf) {
  const img = decodificaPng(buf);
  let n = 0, suma = 0, negros = 0;
  muestras(img, (r, g, b) => { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; suma += l; n++; if (l < 10) negros++; });
  return { ancho: img.w, alto: img.h, luminancia: +(suma / n).toFixed(1), negro: +(negros / n).toFixed(3) };
}
function diferenciaPng(a, b) {
  try {
    const A = decodificaPng(a), B = decodificaPng(b);
    if (A.w !== B.w || A.h !== B.h || A.bpp !== B.bpp) return 1;
    let n = 0, dist = 0;
    muestras(A, (r, g, bl, i) => { n++; if (Math.abs(r - B.data[i]) + Math.abs(g - B.data[i + 1]) + Math.abs(bl - B.data[i + 2]) > 24) dist++; });
    return +(dist / n).toFixed(4);
  } catch { return null; }
}

/* ───────────────────────── instrumentación (se inyecta antes que el código de la página) ───────────────────────── */
function INSTRUMENTACION() {
  if (window.top !== window || window.__qa) return;
  const ahora = () => Math.round(performance.now());
  const qa = { gl: [], glFallos: [], glPerdidos: [], eventos: [], malkevniaEn: null, apiEn: null, modulosEn: null, modulosDetalle: null, modoError: null, _overlay: null };
  try { Object.defineProperty(window, '__qa', { value: qa, configurable: true }); } catch { window.__qa = qa; }

  const resumen = (v, prof = 0) => {
    try {
      if (v == null || typeof v === 'number' || typeof v === 'boolean') return v ?? null;
      if (typeof v === 'string') return v.length > 200 ? v.slice(0, 200) + '…' : v;
      if (typeof v === 'function') return '[función]';
      if (Array.isArray(v)) {
        if (prof > 1 || (prof === 1 && !v.every((x) => x == null || ['string', 'number', 'boolean'].includes(typeof x)))) return `[lista de ${v.length}]`;
        return v.slice(0, 30).map((x) => resumen(x, prof + 1));
      }
      if (typeof v === 'object') {
        if (prof > 0) return '[objeto]';
        const o = {}, ks = Object.keys(v);
        ks.slice(0, 40).forEach((k) => { o[k] = resumen(v[k], prof + 1); });
        if (ks.length > 40) o['…'] = `${ks.length - 40} claves más`;
        return o;
      }
      return String(v);
    } catch { return '[ilegible]'; }
  };

  // 1 · cuándo aparece window.Malkevnia (y su teleport): sondeo ligero, sin trampas en window
  const sondeo = setInterval(() => {
    const m = window.Malkevnia;
    if (m && qa.malkevniaEn == null) qa.malkevniaEn = ahora();
    if (m && typeof m.teleport === 'function' && qa.apiEn == null) { qa.apiEn = ahora(); clearInterval(sondeo); }
  }, 25);
  setTimeout(() => clearInterval(sondeo), 300000);

  // 2 · eventos malkevnia:* (incluido malkevnia:modules)
  const anotar = (ev) => {
    if (qa.eventos.length < 400) qa.eventos.push({ tipo: ev.type, t: ahora(), detalle: resumen(ev.detail) });
    if (ev.type === 'malkevnia:modules' && qa.modulosEn == null) { qa.modulosEn = ahora(); qa.modulosDetalle = resumen(ev.detail); }
  };
  const despachar = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function dispatchEvent(ev) {
    try { if (ev && typeof ev.type === 'string' && ev.type.startsWith('malkevnia:')) anotar(ev); } catch {}
    return despachar.call(this, ev);
  };
  addEventListener('malkevnia:modules', (e) => { try { if (qa.modulosEn == null) anotar(e); } catch {} });

  // 3 · contextos WebGL: cuántos se crean, cuáles siguen vivos y cuántas llamadas de dibujo hace cada uno
  const registros = new WeakMap(), ctxDeCanvas = new WeakMap();
  const describir = (c) => {
    try {
      if (typeof HTMLCanvasElement !== 'undefined' && c instanceof HTMLCanvasElement) {
        const partes = [];
        for (let el = c, i = 0; el && el !== document.body && el !== document.documentElement && i < 3; i++, el = el.parentElement) {
          const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '';
          partes.unshift(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls);
        }
        return (c.isConnected ? '' : '(fuera del DOM) ') + partes.join(' > ') + ` ${c.width}×${c.height}`;
      }
      return `OffscreenCanvas ${c.width}×${c.height}`;
    } catch { return '?'; }
  };
  const origen = () => {
    const urls = [];
    for (const l of String(new Error().stack || '').split('\n').slice(1)) {
      const m = l.match(/(https?:\/\/[^\s)]+?):(\d+):\d+/);
      if (m && !urls.some((u) => u.startsWith(m[1] + ':'))) urls.push(m[1] + ':' + m[2]);
      if (urls.length >= 3) break;
    }
    return urls;
  };
  const envolver = (proto) => {
    const orig = proto && proto.getContext;
    if (typeof orig !== 'function') return;
    proto.getContext = function getContext(tipo, ...resto) {
      const ctx = orig.call(this, tipo, ...resto);
      try {
        const t = String(tipo).toLowerCase();
        if (t === 'webgl' || t === 'webgl2' || t === 'experimental-webgl') {
          if (!ctx) { if (!ctxDeCanvas.has(this)) qa.glFallos.push({ t: ahora(), tipo: t, canvas: describir(this), origen: origen() }); }
          else if (!registros.has(ctx)) {
            const reg = { id: qa.gl.length + 1, tipo: t, t: ahora(), canvas: describir(this), origen: origen(), ref: new WeakRef(ctx), dibujos: 0 };
            registros.set(ctx, reg); ctxDeCanvas.set(this, ctx); qa.gl.push(reg);
            try { this.addEventListener('webglcontextlost', () => qa.glPerdidos.push({ id: reg.id, t: ahora(), voluntaria: reg.voluntario != null })); } catch {}
          }
        } else if (ctx && !ctxDeCanvas.has(this)) ctxDeCanvas.set(this, ctx);
      } catch {}
      return ctx;
    };
  };
  envolver(window.HTMLCanvasElement && HTMLCanvasElement.prototype);
  envolver(window.OffscreenCanvas && OffscreenCanvas.prototype);
  // pérdida voluntaria (WEBGL_lose_context.loseContext(), p. ej. renderer.forceContextLoss()): no es un fallo
  const envolverExt = (proto) => {
    const orig = proto && proto.getExtension;
    if (typeof orig !== 'function') return;
    proto.getExtension = function getExtension(nombre) {
      const ext = orig.call(this, nombre);
      try {
        if (ext && String(nombre).toUpperCase() === 'WEBGL_LOSE_CONTEXT' && !ext.__qa) {
          const ctx = this, lose = ext.loseContext;
          Object.defineProperty(ext, '__qa', { value: true });
          ext.loseContext = function loseContext() { const r = registros.get(ctx); if (r) r.voluntario = ahora(); return lose.call(this); };
        }
      } catch {}
      return ext;
    };
  };
  envolverExt(window.WebGLRenderingContext && WebGLRenderingContext.prototype);
  envolverExt(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype);
  const contar = (proto) => {
    if (!proto) return;
    for (const m of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      const orig = proto[m];
      if (typeof orig !== 'function') continue;
      proto[m] = function (...a) { const r = registros.get(this); if (r) r.dibujos++; return orig.apply(this, a); };
    }
  };
  contar(window.WebGLRenderingContext && WebGLRenderingContext.prototype);
  contar(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype);

  const naveCtx = () => { try { return window.Malkevnia?.renderer?.getContext?.() || null; } catch { return null; } };
  qa.contextos = () => {
    const nave = naveCtx();
    const lista = qa.gl.map((r) => {
      const c = r.ref.deref();
      let estado = 'liberado';
      if (c) estado = c.isContextLost() ? (r.voluntario != null ? 'cerrado' : 'perdido') : c.canvas && c.canvas.isConnected === false ? 'vivo-fuera-dom' : 'vivo';
      return { id: r.id, tipo: r.tipo, t: r.t, canvas: r.canvas, origen: r.origen, estado, nave: !!c && c === nave, dibujos: r.dibujos, cerradoVoluntario: r.voluntario ?? null };
    });
    const n = (e) => lista.filter((x) => x.estado === e).length;
    return {
      creados: lista.length, vivos: n('vivo') + n('vivo-fuera-dom'), enDom: n('vivo'), fueraDom: n('vivo-fuera-dom'), perdidos: n('perdido'), cerrados: n('cerrado'), liberados: n('liberado'),
      fallidos: qa.glFallos.slice(), eventosPerdida: qa.glPerdidos.slice(), naveId: (lista.find((x) => x.nave) || {}).id ?? null, lista,
    };
  };
  qa.dibujos = () => { const o = {}; for (const r of qa.gl) o[r.id] = r.dibujos; return o; };

  // congela el bucle rAF de la página mientras se hace una captura: con SwiftShader cargado, cada captura
  // esperaría a un frame lentísimo. La captura muestra el último frame pintado, que es lo que se ve en pantalla.
  const rafOrig = window.requestAnimationFrame.bind(window), cafOrig = window.cancelAnimationFrame.bind(window);
  const cola = new Map();
  let congelado = false, sigId = 1e9;
  window.requestAnimationFrame = function requestAnimationFrame(cb) { if (!congelado) return rafOrig(cb); const id = ++sigId; cola.set(id, cb); return id; };
  window.cancelAnimationFrame = function cancelAnimationFrame(id) { if (cola.delete(id)) return undefined; return cafOrig(id); };
  qa.raf = rafOrig;
  qa.congelar = () => new Promise((res) => { congelado = true; rafOrig(() => rafOrig(() => res(cola.size))); });
  qa.descongelar = () => { congelado = false; const l = [...cola.values()]; cola.clear(); for (const cb of l) rafOrig(cb); return l.length; };
  qa.frames = (n, maxMs) => new Promise((res) => {
    let k = 0, hecho = false;
    const t0 = performance.now(), fin = () => { if (!hecho) { hecho = true; res({ frames: k, ms: Math.round(performance.now() - t0) }); } };
    const f = () => { k++; if (k >= n || performance.now() - t0 > maxMs) fin(); else rafOrig(f); };
    rafOrig(f); setTimeout(fin, maxMs + 1000);
  });
  qa.naveId = () => { const c = naveCtx(); const r = c && registros.get(c); return r ? r.id : null; };
  qa.webgl = () => {
    const g = naveCtx(); if (!g) return null;
    try { const e = g.getExtension('WEBGL_debug_renderer_info'); return String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)); } catch { return null; }
  };

  // 4 · HUD: cajas, solapes, fuera del viewport, etiqueta de #prompt y de #room
  const visible = (el) => {
    if (!el || !el.isConnected) return false;
    try { if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; } catch {}
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };
  qa.visible = (sel) => visible(document.querySelector(sel));
  const caja = (el) => { const r = el.getBoundingClientRect(), f = (v) => Math.round(v * 10) / 10; return { x: f(r.left), y: f(r.top), w: f(r.width), h: f(r.height), der: f(r.right), abajo: f(r.bottom) }; };
  const SEL_TACTIL = '#joy, #act, .cm-ghost, .cm-base.on, .cm-btn, [data-tactil], [data-touch-control]';
  qa.hud = () => {
    const vw = innerWidth, vh = innerHeight, items = [];
    for (const id of ['room', 'mini', 'prompt', 'help', 'sound']) {
      const el = document.getElementById(id);
      items.push({ nombre: '#' + id, grupo: 'hud', existe: !!el, visible: visible(el), el });
    }
    const vistos = new Set();
    for (const el of document.querySelectorAll(SEL_TACTIL)) {
      if (vistos.has(el)) continue; vistos.add(el);
      let nombre = el.id ? '#' + el.id : '.' + [...el.classList].filter((c) => c !== 'on' && c !== 'down').join('.');
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt && el.tagName === 'BUTTON') nombre += ` «${txt.slice(0, 20)}»`;
      items.push({ nombre, grupo: 'táctil', existe: true, visible: visible(el), el });
    }
    const vis = items.filter((i) => i.visible);
    for (const i of vis) i.caja = caja(i.el);
    const solapes = [];
    for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) {
      const A = vis[a], B = vis[b];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const w = Math.min(A.caja.der, B.caja.der) - Math.max(A.caja.x, B.caja.x), h = Math.min(A.caja.abajo, B.caja.abajo) - Math.max(A.caja.y, B.caja.y);
      if (w > 1 && h > 1) solapes.push({ a: A.nombre, b: B.nombre, w: Math.round(w), h: Math.round(h) });
    }
    const fuera = vis.filter((i) => i.caja.x < -1 || i.caja.y < -1 || i.caja.der > vw + 1 || i.caja.abajo > vh + 1).map((i) => ({ nombre: i.nombre, caja: i.caja }));
    const pr = document.getElementById('prompt');
    let etiqueta = null;
    if (visible(pr)) { const c = pr.cloneNode(true); c.querySelectorAll('kbd').forEach((k) => k.remove()); etiqueta = c.textContent.replace(/\s+/g, ' ').trim() || null; }
    const room = document.getElementById('room');
    return {
      vw, vh, scrollW: document.documentElement.scrollWidth, scrollWBody: document.body ? document.body.scrollWidth : null,
      items: items.map(({ el, ...r }) => r), solapes, fuera, etiqueta,
      sala: visible(room) ? room.innerText.replace(/\s+/g, ' ').trim() : null,
    };
  };

  // 5 · modos a pantalla completa: localiza la capa con un canvas que cubre la ventana
  qa.overlay = (sel) => {
    const vw = innerWidth, vh = innerHeight;
    let naveCanvas = null; try { naveCanvas = window.Malkevnia?.renderer?.domElement || null; } catch {}
    naveCanvas = naveCanvas || document.getElementById('c');
    const grande = (el) => { const r = el.getBoundingClientRect(); return r.width >= vw * 0.9 && r.height >= vh * 0.9; };
    const lienzo = (el) => (el.tagName === 'CANVAS' ? el : [...el.querySelectorAll('canvas')].find((c) => c !== naveCanvas && grande(c)) || null);
    let el = null;
    if (sel) { const e = document.querySelector(sel); if (e && visible(e)) { const cv = lienzo(e); if (cv && grande(cv)) el = e; } }
    else {
      const cands = [];
      for (const e of document.body.querySelectorAll('*')) {
        if (e === naveCanvas || ['start', 'pause', 'panel', 'fade'].includes(e.id) || e.closest('#start, #pause, #panel')) continue;
        if (e.tagName !== 'CANVAS' && !e.querySelector('canvas')) continue;
        const pos = getComputedStyle(e).position;
        if ((pos !== 'fixed' && pos !== 'absolute') || !grande(e) || !visible(e)) continue;
        const cv = lienzo(e);
        if (cv && cv !== naveCanvas) cands.push(e);
      }
      el = cands.find((e) => !cands.some((o) => o !== e && o.contains(e))) || null;
    }
    if (el) {
      qa._overlay = new WeakRef(el);
      const r = lienzo(el).getBoundingClientRect();
      return { tipo: 'overlay', id: el.id || null, clase: typeof el.className === 'string' ? el.className : '', canvas: { w: Math.round(r.width), h: Math.round(r.height) } };
    }
    const panel = document.getElementById('panel');
    if (visible(panel)) return { tipo: 'panel', texto: panel.innerText.replace(/\s+/g, ' ').trim().slice(0, 300) };
    if (qa.modoError) return { tipo: 'error', texto: qa.modoError };
    return null;
  };
  qa.overlayActivo = () => { const el = qa._overlay && qa._overlay.deref(); return !!el && el.isConnected && visible(el); };
  qa.llamar = (ruta, arg) => {
    qa.modoError = null;
    let f = window.Malkevnia, ctx = null;
    for (const k of ruta.split('.')) { ctx = f; f = f == null ? undefined : f[k]; }
    if (typeof f !== 'function') return `window.Malkevnia.${ruta} no es una función`;
    try {
      const r = arg === undefined ? f.call(ctx) : f.call(ctx, arg);
      if (r && typeof r.then === 'function') r.then(null, (e) => { qa.modoError = String((e && e.stack) || e).slice(0, 600); });
    } catch (e) { return String((e && e.stack) || e).slice(0, 600); }
    return null;
  };
  qa.modos = () => {
    const M = window.Malkevnia; if (!M) return [];
    const conocidas = new Set(['openUniverse', 'showPanel', 'teleport', 'registerModule', 'clearRoom', 'onFrame', 'suspend', 'resume', 'addCollider', 'addInteract']);
    const patron = /vuelo|volar|flight|fly|descen|lanzadera|shuttle|surface|superficie|planet|aterriz|universo|universe|modo|mode/i;
    const excluir = /^(close|cerrar|exit|salir|leave|stop|parar|dispose|unmount|off|remove|quitar|set|get|is|has|on[A-Z_]|add|register|clear|load|cargar|show|hide|toggle|update|render|list|listar)/;
    const out = [];
    const ver = (obj, pre) => {
      for (const k of Object.keys(obj)) {
        let v; try { v = obj[k]; } catch { continue; }
        if (typeof v === 'function' && !conocidas.has(pre + k) && patron.test(k) && !excluir.test(k)) out.push({ ruta: pre + k, aridad: v.length });
      }
    };
    ver(M, '');
    for (const k of Object.keys(M)) { let v; try { v = M[k]; } catch { continue; } if (v && typeof v === 'object' && !Array.isArray(v) && /^(modes?|modos?)$/i.test(k)) ver(v, k + '.'); }
    let arg = null;   // argumento de prueba para funciones con parámetros, p. ej. descend(id)
    for (const k of Object.keys(M)) {
      if (!/planet|planeta|destin|hobb/i.test(k)) continue;
      let v; try { v = M[k]; } catch { continue; }
      if (Array.isArray(v) && v.length) { const p = v[0]; arg = typeof p === 'string' ? p : (p && (p.id ?? p.slug)) ?? null; if (arg) break; }
    }
    for (const m of out) if (m.aridad > 0 && arg != null) m.arg = arg;
    return out;
  };
}

/* ───────────────────────── un perfil completo ───────────────────────── */
async function ejecutarPerfil(nombre, resultados) {
  const movil = nombre === 'movil';
  const R = {
    perfil: nombre, etiqueta: movil ? 'Móvil (Pixel 7)' : 'Escritorio (1440×900)', inicio: new Date().toISOString(), duracionMs: null,
    pasos: [], capturas: [], consola: [], excepciones: [], red: { total: 0, http: [], fallos: [] },
    three: { peticiones: [], versiones: [], avisoMultiples: [], revision: null },
    entorno: {}, carga: {}, arranque: {}, recorrido: { salas: [] }, hud: { instantaneas: [] }, paneles: {}, modos: [], modosExtra: null,
    contextos: {}, eventos: [], recargas: 0, crash: false, problemas: [], comprobaciones: {},
  };
  resultados.push(R);
  const tIni = Date.now(), limite = tIni + T.perfil;
  let fase = 'carga', nCap = 0, browser = null, page = null, cdp = null;
  log(`▶ Perfil ${R.etiqueta}`);

  const paso = async (titulo, ms, fn) => {
    if (R.crash) { R.pasos.push({ nombre: titulo, ok: false, ms: 0, error: 'omitido: la página falló (crash)' }); return undefined; }
    if (Date.now() > limite) { R.pasos.push({ nombre: titulo, ok: false, ms: 0, error: 'omitido: se agotó el tiempo total del perfil' }); return undefined; }
    const t = Date.now();
    let timer;
    const p = Promise.resolve().then(fn);
    p.catch(() => {});
    try {
      const v = await Promise.race([p, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`tiempo agotado (${seg(ms)})`)), ms); })]);
      R.pasos.push({ nombre: titulo, ok: true, ms: Date.now() - t });
      return v;
    } catch (e) {
      const msg = String(e?.message || e).split('\n')[0].slice(0, 300);
      R.pasos.push({ nombre: titulo, ok: false, ms: Date.now() - t, error: msg });
      log(`  ✗ ${titulo}: ${msg}`);
      return undefined;
    } finally { clearTimeout(timer); }
  };
  const captura = async (titulo, { guardar = true } = {}) => {
    const archivo = guardar ? `${nombre}-${String(++nCap).padStart(2, '0')}-${slug(titulo)}.png` : null;
    let buf;
    // se congela el bucle rAF de la página (como mucho 20 s esperando al frame en curso) y se descongela pase lo que pase
    await Promise.race([ev(() => window.__qa.congelar()).catch(() => {}), espera(20e3)]);
    try { buf = await page.screenshot({ path: archivo ? path.join(OUT, archivo) : undefined, scale: 'css', timeout: 60e3 }); }
    finally { await ev(() => window.__qa.descongelar()).catch(() => {}); }
    let stats = null;
    try { stats = estadisticasPng(buf); } catch (e) { stats = { error: String(e.message) }; }
    if (archivo) R.capturas.push({ nombre: titulo, archivo, fase, ...stats });
    return { archivo, buf, stats };
  };
  const guardarBuf = (titulo, buf, stats) => {
    const archivo = `${nombre}-${String(++nCap).padStart(2, '0')}-${slug(titulo)}.png`;
    writeFileSync(path.join(OUT, archivo), buf);
    R.capturas.push({ nombre: titulo, archivo, fase, ...stats });
    return archivo;
  };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const contextos = async () => {
    if (cdp) { try { await cdp.send('HeapProfiler.collectGarbage'); } catch {} }
    await espera(250);
    return ev(() => window.__qa.contextos());
  };
  const medirRender = (ms) => ev((ms) => new Promise((res) => {
    const M = window.Malkevnia, info = M && M.renderer && M.renderer.info && M.renderer.info.render;
    const f0 = info ? info.frame : null, d0 = window.__qa.dibujos();
    let ticks = 0, quitar = null, hecho = false, n = 0;
    try { if (M && typeof M.onFrame === 'function') { const r = M.onFrame(() => { ticks++; }); if (typeof r === 'function') quitar = r; } } catch {}
    const t0 = performance.now();
    const fin = () => {
      if (hecho) return; hecho = true;
      try { if (quitar) quitar(); } catch {}
      const dt = Math.max(1, performance.now() - t0), d1 = window.__qa.dibujos(), dib = {};
      for (const k of Object.keys(d1)) if (d1[k] - (d0[k] || 0) > 0) dib[k] = d1[k] - (d0[k] || 0);
      res({ fps: Math.round((n / dt) * 10000) / 10, frames: n, ms: Math.round(dt), renders: info ? info.frame - f0 : null, ticks: quitar ? ticks : null, dibujos: dib, naveId: window.__qa.naveId() });
    };
    const raf = window.__qa.raf || requestAnimationFrame;
    const paso = (t) => { n++; if (t - t0 < ms) raf(paso); else fin(); };
    raf(paso);
    setTimeout(fin, ms + 4000);   // por si rAF se detiene
  }), ms);
  // espera a que la página haya pintado n frames de verdad (con la máquina cargada, el tiempo fijo no basta)
  const frames = (n = 3, maxMs = 20e3) => ev(([n, maxMs]) => window.__qa.frames(n, maxMs), [n, maxMs]).catch(() => null);
  const visible = (sel) => ev((s) => window.__qa.visible(s), sel).catch(() => false);
  const pulsar = async (loc) => { if (movil) { try { await loc.tap({ timeout: 8e3 }); return 'toque'; } catch {} } await loc.click({ timeout: 8e3 }); return 'clic'; };
  const quitarPausa = async () => {
    if (!(await visible('#pause'))) return false;
    try { await pulsar(page.locator('#pause button:visible').first()); } catch { await page.keyboard.press('Escape').catch(() => {}); }
    await espera(400);
    return true;
  };
  const cerrarPanel = async () => {
    if (!(await visible('#panel'))) return null;
    const botones = page.locator('#panel button:visible');
    const n = await botones.count();
    let boton = null, etiqueta = null;
    for (let i = 0; i < n && !boton; i++) {
      const t = ((await botones.nth(i).innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();
      if (/cerrar|close|volver|aceptar|^ok$|continuar|salir/i.test(t)) { boton = botones.nth(i); etiqueta = t; }
    }
    if (!boton && (await page.locator('#pClose').count())) { boton = page.locator('#pClose'); etiqueta = '#pClose'; }
    if (!boton && n) { boton = botones.nth(n - 1); etiqueta = ((await boton.innerText().catch(() => '')) || '?').trim(); }
    if (!boton) { await page.keyboard.press('Escape').catch(() => {}); return { boton: null, cerrado: !(await visible('#panel')) }; }
    await pulsar(boton);
    const cerrado = await page.waitForFunction(() => !window.__qa.visible('#panel'), null, { timeout: 5e3, polling: 100 }).then(() => true, () => false);
    return { boton: etiqueta, cerrado };
  };
  const embarcar = async (reg) => {
    const go = page.locator('#go');
    await go.waitFor({ state: 'visible', timeout: T.go });
    const tVis = Date.now();
    await page.waitForFunction(() => { const b = document.getElementById('go'); return !!b && !b.disabled && b.getAttribute('aria-disabled') !== 'true'; }, null, { timeout: T.go, polling: 200 });
    reg.esperaHabilitadoMs = Date.now() - tVis;
    const tClick = Date.now();
    reg.via = await pulsar(go);
    reg.pulsado = true;
    reg.inicioOculto = await page.waitForFunction(() => !window.__qa.visible('#go'), null, { timeout: 15e3, polling: 100 }).then(() => true, () => false);
    reg.hudVisible = await page.waitForFunction(() => window.__qa.visible('#room'), null, { timeout: 15e3, polling: 100 }).then(() => true, () => false);
    reg.hastaHudMs = Date.now() - tClick;
    await espera(1500);
    await frames(3);
    reg.pointerLock = await ev(() => !!document.pointerLockElement);
    reg.pausa = await quitarPausa();
    reg.ok = reg.inicioOculto && reg.hudVisible;
  };
  const recuperar = async (motivo) => {
    log(`  ↻ recargo la página para seguir (${motivo})`);
    R.recargas++;
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60e3 });
    await page.waitForFunction(() => window.Malkevnia, null, { timeout: T.malkevnia, polling: 100 });
    await page.waitForFunction(() => window.__qa && window.__qa.modulosEn != null, null, { timeout: T.modulos, polling: 250 }).catch(() => {});
    await embarcar({});
  };
  const salirModo = async () => {
    const volver = page.locator('button, [role="button"], a').filter({ hasText: /volver a la nave/i });
    let via = null;
    for (let intento = 1; intento <= 3; intento++) {
      let pulsado = false;
      const n = await volver.count().catch(() => 0);
      for (let i = 0; i < n && !pulsado; i++) {
        const b = volver.nth(i);
        if (!(await b.isVisible().catch(() => false))) continue;
        // con SwiftShader (1 fps) la espera de «elemento estable» puede agotarse aunque el botón funcione: entonces, clic directo
        try { await pulsar(b); pulsado = true; via = 'botón «Volver a la nave»'; }
        catch { try { await b.evaluate((el) => el.click()); pulsado = true; via = 'botón «Volver a la nave» (clic directo)'; } catch {} }
      }
      if (!pulsado) { await page.keyboard.press('Escape').catch(() => {}); via = 'tecla Escape'; }
      const fuera = await page.waitForFunction(() => !window.__qa.overlayActivo(), null, { timeout: 8e3, polling: 200 }).then(() => true, () => false);
      if (fuera) return { ok: true, via, intentos: intento };
    }
    return { ok: false, via, intentos: 3 };
  };

  // un modo a pantalla completa: abrir, ver que pinta, salir, ver que la nave vuelve a pintar y contar contextos
  const probarModo = async ({ titulo, ruta, arg, selector, ciclos }) => {
    const reg = { nombre: titulo, llamada: `window.Malkevnia.${ruta}(${arg === undefined ? '' : JSON.stringify(arg)})`, selector, ciclos: [] };
    R.modos.push(reg);
    fase = 'modo:' + titulo;
    await quitarPausa();
    if (await visible('#panel')) await cerrarPanel();
    reg.contextosAntes = await contextos();
    for (let c = 1; c <= ciclos; c++) {
      const ci = { n: c };
      reg.ciclos.push(ci);
      const t0 = Date.now();
      const err = await ev(([r, a]) => window.__qa.llamar(r, a ?? undefined), [ruta, arg ?? null]);
      if (err) { ci.error = err; break; }
      const h = await page.waitForFunction((s) => window.__qa.overlay(s), selector, { timeout: T.modoAbre, polling: 250 }).then((x) => x.jsonValue(), () => null);
      ci.abreMs = Date.now() - t0;
      if (!h) {
        ci.abre = false;
        if (selector) {   // ¿se abrió en otro contenedor?
          const otro = await ev(() => window.__qa.overlay(null)).catch(() => null);
          if (otro && otro.tipo === 'overlay') { ci.otroContenedor = otro; await salirModo(); }
        }
        ci.errorAsync = await ev(() => window.__qa.modoError);
        break;
      }
      if (h.tipo === 'panel') { ci.abre = false; ci.panel = h.texto; ci.cierrePanel = await cerrarPanel(); break; }
      if (h.tipo === 'error') { ci.abre = false; ci.error = h.texto; break; }
      ci.abre = true; ci.overlay = h;
      // ¿pinta? algún contexto WebGL hace llamadas de dibujo mientras el modo está abierto
      const d0 = await ev(() => window.__qa.dibujos());
      const tP = Date.now();
      ci.pinta = await page.waitForFunction((d0) => { const d = window.__qa.dibujos(); return Object.keys(d).some((k) => d[k] > (d0[k] || 0)); }, d0, { timeout: T.modoPinta, polling: 250 }).then(() => true, () => false);
      ci.pintaMs = Date.now() - tP;
      if (c === 1) {
        await espera(opt.rapido ? 1500 : 3000);   // que termine el fundido y se vea algo
        const a = await captura(`modo-${titulo}`);
        ci.captura = a.archivo; ci.imagen = a.stats;
        ci.render = await medirRender(1000);
        const b = await captura(`modo-${titulo}-b`, { guardar: false });
        ci.cambio = diferenciaPng(a.buf, b.buf);
      } else await espera(2000);
      ci.errorAsync = await ev(() => window.__qa.modoError);
      // salir
      const s = await salirModo();
      ci.salida = s.via; ci.salidaIntentos = s.intentos; ci.cerrado = s.ok;
      if (selector) ci.contenedorQueda = await ev((sel) => !!document.querySelector(sel), selector);
      if (!s.ok) {
        ci.captura2 = (await captura(`modo-${titulo}-atascado`)).archivo;
        await recuperar(`no se pudo salir de ${titulo}`).catch((e) => { ci.recuperacion = String(e.message); });
        break;
      }
      await espera(1500);   // fundido de vuelta
      await frames(3);
      await quitarPausa();
      ci.tras = await medirRender(1500);
      const naveId = ci.tras.naveId;
      ci.naveDibuja = naveId != null ? (ci.tras.dibujos[naveId] || 0) > 0 : ci.tras.renders != null ? ci.tras.renders > 0 : ci.tras.ticks != null ? ci.tras.ticks > 0 : null;
      ci.segundoPlano = Object.keys(ci.tras.dibujos).filter((k) => +k !== naveId).map(Number);
      ci.hud = await visible('#room');
      if (c === 1) {
        const a = await captura(`tras-${titulo}`);
        await espera(1000);
        const b = await captura(`tras-${titulo}-b`, { guardar: false });
        ci.capturaTras = a.archivo; ci.imagenTras = a.stats; ci.cambioTras = diferenciaPng(a.buf, b.buf);
        if (ci.naveDibuja == null) ci.naveDibuja = ci.cambioTras > 0.0005;
      }
      ci.contextos = await contextos();
      log(`  · ${titulo} (ciclo ${c}): abre en ${seg(ci.abreMs)}, pinta ${ci.pinta ? 'sí' : 'no'}, salida por ${ci.salida}, nave ${ci.naveDibuja ? 'pinta' : 'NO pinta'}, contextos vivos ${reg.contextosAntes.vivos} → ${ci.contextos.vivos}`);
    }
  };

  try {
    browser = await chromium.launch({ headless: true, args: GL_ARGS });
    R.entorno.navegador = 'Chromium ' + browser.version();
    const base = movil ? { ...devices['Pixel 7'] } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
    const context = await browser.newContext({ ...base, locale: 'es-ES' });
    await context.addInitScript(INSTRUMENTACION);
    page = await context.newPage();
    page.setDefaultTimeout(30e3);
    try { cdp = await context.newCDPSession(page); } catch { cdp = null; }
    page.on('console', (m) => {
      const tipo = m.type(), texto = m.text();
      if (/Multiple instances of Three\.js/i.test(texto)) R.three.avisoMultiples.push({ texto, fase });
      if (tipo !== 'error' && tipo !== 'warning') return;
      const loc = m.location() || {};
      R.consola.push({ tipo: tipo === 'warning' ? 'aviso' : 'error', texto: texto.slice(0, 2000), url: loc.url || null, linea: loc.lineNumber ?? null, fase, t: Date.now() - tIni });
    });
    page.on('pageerror', (e) => R.excepciones.push({ texto: String(e?.message || e).slice(0, 1000), pila: String(e?.stack || '').split('\n').slice(0, 6).join('\n'), fase, t: Date.now() - tIni }));
    page.on('request', (q) => {
      const u = q.url();
      if (!/^https?:/.test(u)) return;
      R.red.total++;
      if (/\/three\.module(\.min)?\.js(?:[?#]|$)/.test(u)) R.three.peticiones.push({ url: u, fase });
      const v = u.match(/\/three@([^/]+)\//);   // la nuestra va en three/, sin versión en la dirección: la dice ella misma (window.__THREE__)
      if (v && !R.three.versiones.includes(v[1])) R.three.versiones.push(v[1]);
    });
    page.on('requestfailed', (q) => { const u = q.url(); if (/^https?:/.test(u)) R.red.fallos.push({ url: u, error: q.failure()?.errorText || '?', tipo: q.resourceType(), fase }); });
    page.on('response', (r) => { if (r.status() >= 400) R.red.http.push({ url: r.url(), estado: r.status(), tipo: r.request().resourceType(), fase }); });
    page.on('crash', () => { R.crash = true; log('  ✗ la página ha fallado (crash)'); });

    /* 1 · carga */
    await paso('Carga: navegación y window.Malkevnia', T.malkevnia + 70e3, async () => {
      fase = 'carga';
      const resp = await page.goto(opt.url, { waitUntil: 'domcontentloaded', timeout: 60e3 });
      R.carga.estadoHttp = resp ? resp.status() : null;
      await page.waitForFunction(() => !!window.Malkevnia, null, { timeout: T.malkevnia, polling: 100 });
      R.carga.malkevniaOk = true;
    });
    if (R.carga.estadoHttp != null || R.carga.malkevniaOk) {
      await paso('Carga: evento malkevnia:modules', T.modulos + 10e3, async () => {
        if (!R.carga.malkevniaOk) return;
        R.carga.modulosOk = await page.waitForFunction(() => window.__qa && window.__qa.modulosEn != null, null, { timeout: T.modulos, polling: 250 }).then(() => true, () => false);
      });
      await paso('Carga: tiempos y entorno', 20e3, async () => {
        Object.assign(R.carga, await ev(() => {
          const q = window.__qa, nav = performance.getEntriesByType('navigation')[0] || {};
          const M = window.Malkevnia;
          return {
            malkevniaEn: q.malkevniaEn, apiEn: q.apiEn, modulosEn: q.modulosEn, modulosDetalle: q.modulosDetalle,
            dcl: Math.round(nav.domContentLoadedEventEnd || 0) || null, load: Math.round(nav.loadEventEnd || 0) || null,
            compatMode: document.compatMode, metaViewport: document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? null,
            apiClaves: M ? Object.keys(M) : [], apiFallidos: M && Array.isArray(M.failed) ? M.failed : null,
          };
        }));
        Object.assign(R.entorno, await ev(() => ({
          webgl: window.__qa.webgl(), innerWidth, innerHeight, screenW: screen.width, screenH: screen.height, dpr: devicePixelRatio,
          escalaVisual: window.visualViewport ? Math.round(visualViewport.scale * 1000) / 1000 : null,
          tactil: matchMedia('(pointer: coarse)').matches, ua: navigator.userAgent,
        })));
      });
    }

    /* 3 · arranque */
    if (R.carga.malkevniaOk) {
      await paso('Arranque: pantalla de inicio y #go', T.go * 2 + 40e3, async () => {
        fase = 'arranque';
        R.arranque.capturaInicio = (await captura('inicio')).archivo;
        await embarcar(R.arranque);
        const h = await ev(() => window.__qa.hud());
        const cap = await captura('a-bordo');
        R.arranque.capturaABordo = cap.archivo;
        R.hud.instantaneas.push({ momento: 'recién embarcado', captura: cap.archivo, ...h });
        R.contextos.arranque = await contextos();
        log(`  · embarque: #go habilitado tras ${seg(R.arranque.esperaHabilitadoMs)}, HUD ${R.arranque.hudVisible ? 'visible' : 'NO visible'} en ${seg(R.arranque.hastaHudMs)}`);
      });
    }

    /* 4 · recorrido por las salas de layout.json */
    let layout = null;
    if (R.arranque.pulsado) {
      layout = await paso('Recorrido: leer layout.json', 20e3, async () => {
        const u = new URL('layout.json', page.url()).href;
        R.recorrido.layoutUrl = u;
        const j = await ev(async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status + ' al pedir ' + u); return r.json(); }, u);
        if (!Array.isArray(j?.rooms)) throw new Error('layout.json no tiene una lista "rooms"');
        R.recorrido.nSalas = j.rooms.length;
        return j;
      });
      if (!layout) R.recorrido.errorLayout = R.pasos.at(-1)?.error;
    }
    for (const sala of layout?.rooms || []) {
      await paso(`Recorrido: sala ${sala.id}`, 60e3 + T.fps, async () => {
        fase = 'sala:' + sala.id;
        const sp = sala.spawn && Number.isFinite(+sala.spawn.x) && Number.isFinite(+sala.spawn.z)
          ? { x: +sala.spawn.x, z: +sala.spawn.z, yaw: Number.isFinite(+sala.spawn.yaw) ? +sala.spawn.yaw : 0 }
          : Number.isFinite(+sala.x) && Number.isFinite(+sala.z) ? { x: +sala.x + (+sala.width || 0) / 2, z: +sala.z + (+sala.depth || 0) / 2, yaw: 0, deducido: true } : null;
        const reg = { id: sala.id, nombre: sala.name || sala.id, spawn: sp };
        R.recorrido.salas.push(reg);
        if (!sp) throw new Error('la sala no tiene spawn ni coordenadas');
        reg.pausa = await quitarPausa();
        if (await visible('#panel')) reg.panelAbierto = (await cerrarPanel())?.boton || true;
        await ev(({ x, z, yaw }) => { const M = window.Malkevnia; M.teleport(x, z, yaw); if (M.player && typeof M.player.pitch === 'number') M.player.pitch = 0; }, sp);
        await espera(T.sala);
        reg.framesTrasTeleport = (await frames(3))?.frames ?? null;
        const h = await ev(() => window.__qa.hud());
        reg.etiquetaSala = h.sala; reg.prompt = h.etiqueta;
        reg.coincide = h.sala ? normaliza(h.sala).includes(normaliza(reg.nombre)) : null;
        const cap = await captura('sala-' + sala.id);
        reg.captura = cap.archivo; reg.imagen = cap.stats;
        R.hud.instantaneas.push({ momento: 'sala ' + sala.id, captura: cap.archivo, ...h });
        reg.render = await medirRender(T.fps);
        reg.fps = reg.render.fps;
        log(`  · sala ${sala.id}: ${num(reg.fps)} fps · #prompt: ${reg.prompt || '—'}${reg.coincide === false ? ` · ¡#room dice «${h.sala}»!` : ''}`);
      });
    }

    /* 7 · paneles (antes que los modos, que son lo más delicado) */
    if (R.arranque.pulsado) {
      await paso('Paneles: showPanel', 40e3, async () => {
        fase = 'paneles';
        const P = R.paneles;
        P.api = await ev(() => typeof window.Malkevnia?.showPanel === 'function');
        if (!P.api) throw new Error('window.Malkevnia.showPanel no existe');
        await quitarPausa();
        if (await visible('#panel')) await cerrarPanel();
        P.llamada = await ev(() => { try { window.Malkevnia.showPanel('QA', 'Prueba', 'Texto'); return null; } catch (e) { return String(e?.message || e); } });
        P.visible = await page.waitForFunction(() => window.__qa.visible('#panel'), null, { timeout: 5e3, polling: 100 }).then(() => true, () => false);
        if (!P.visible) return;
        P.texto = await ev(() => document.getElementById('panel').innerText.replace(/\s+/g, ' ').trim().slice(0, 300));
        P.contenidoOk = /Prueba/.test(P.texto) && /Texto/.test(P.texto);
        await espera(400);
        P.captura = (await captura('panel')).archivo;
        const c = await cerrarPanel();
        P.boton = c?.boton ?? null; P.cerrado = !!c?.cerrado;
        await espera(500);
        P.pausaTrasCerrar = await quitarPausa();
        P.hudTrasCerrar = await visible('#room');
      });
    }

    /* 6 · modos a pantalla completa */
    if (R.arranque.pulsado) {
      await paso('Modos: universo', 260e3, async () => {
        const hay = await ev(() => typeof window.Malkevnia?.openUniverse === 'function');
        if (!hay) { R.modos.push({ nombre: 'universo', llamada: 'window.Malkevnia.openUniverse()', noExiste: true, ciclos: [] }); return; }
        await probarModo({ titulo: 'universo', ruta: 'openUniverse', selector: '#uniWrap', ciclos: opt.rapido ? 1 : 2 });
      });
      R.modosExtra = (await paso('Modos: buscar otros en window.Malkevnia', 15e3, () => ev(() => window.__qa.modos()))) || [];
      if (opt.rapido && R.modosExtra.length) R.modosExtraOmitidos = true;
      else for (const m of R.modosExtra) {
        await paso(`Modos: ${m.ruta}`, 180e3, () => probarModo({ titulo: m.ruta, ruta: m.ruta, arg: m.arg, selector: null, ciclos: 1 }));
      }
    }

    /* final */
    await paso('Final: contextos, Three.js y eventos', 30e3, async () => {
      fase = 'final';
      R.contextos.final = await contextos();
      R.three.revision = await ev(() => window.__THREE__ ?? window.Malkevnia?.THREE?.REVISION ?? null);
      R.eventos = await ev(() => window.__qa.eventos.slice(0, 200));
    });
  } catch (e) {
    R.errorFatal = String(e?.stack || e).split('\n').slice(0, 4).join('\n');
    log('  ✗ error del arnés: ' + R.errorFatal.split('\n')[0]);
  } finally {
    await browser?.close().catch(() => {});
    R.duracionMs = Date.now() - tIni;
    log(`■ ${R.etiqueta}: ${dur(R.duracionMs)}`);
  }
  return R;
}

/* ───────────────────────── análisis: comprobaciones y problemas ───────────────────────── */
const SEV = { 4: 'crítico', 3: 'grave', 2: 'medio', 1: 'leve' };
const COMPROBACIONES = [
  ['consola', '1 · Consola sin errores'],
  ['red', '1 · Red sin fallos'],
  ['tiempos', '1 · window.Malkevnia y malkevnia:modules'],
  ['three', '2 · Un solo Three.js (0.160.0)'],
  ['webgl', '2 · Contextos WebGL'],
  ['arranque', '3 · Arranque (#go)'],
  ['recorrido', '4 · Recorrido por las salas'],
  ['hud', '5 · HUD y viewport'],
  ['modos', '6 · Modos a pantalla completa'],
  ['paneles', '7 · Paneles'],
];
const corta = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const rutaCorta = (u) => { try { const x = new URL(u); return (x.host.includes('localhost') || x.host.startsWith('127.') ? '' : x.host) + x.pathname; } catch { return u; } };
function agrupar(lista, clave = (x) => x.texto) {
  const m = new Map();
  for (const x of lista) {
    const k = corta(clave(x), 400);
    if (!m.has(k)) m.set(k, { texto: k, n: 0, fases: [], url: x.url ? `${rutaCorta(x.url)}${x.linea != null ? ':' + (x.linea + 1) : ''}` : null, primero: x });
    const g = m.get(k); g.n++;
    if (x.fase && !g.fases.includes(x.fase)) g.fases.push(x.fase);
  }
  return [...m.values()];
}
const capturaDeFase = (R, fase) => (R.capturas.find((c) => c.fase === fase) || (fase === 'carga' ? R.capturas[0] : null))?.archivo || null;

function analizar(R) {
  const P = [];
  const add = (comprobacion, estado, sev, texto, extra = {}) => P.push({ comprobacion, estado, sev, texto, perfil: R.perfil, ...extra });
  const noProbado = new Set();
  const paso = (prefijo) => R.pasos.filter((p) => p.nombre.startsWith(prefijo));
  const pasoFallido = (prefijo) => paso(prefijo).find((p) => !p.ok);

  // 1 · consola
  for (const g of agrupar(R.excepciones)) add('consola', 'FALLO', 3, `Excepción no capturada: ${corta(g.texto)}`, { veces: g.n, fases: g.fases, captura: capturaDeFase(R, g.fases[0]) });
  for (const g of agrupar(R.consola.filter((c) => c.tipo === 'error'))) add('consola', 'FALLO', 3, `Error de consola: ${corta(g.texto)}`, { veces: g.n, fases: g.fases, origen: g.url, captura: capturaDeFase(R, g.fases[0]) });
  const avisos = R.consola.filter((c) => c.tipo === 'aviso');
  if (avisos.length) add('consola', 'AVISO', 1, `${avisos.length} avisos de consola (${agrupar(avisos).length} distintos; lista completa en el detalle)`);

  // 1 · red
  for (const g of agrupar(R.red.http, (x) => `HTTP ${x.estado} ${x.url}`)) {
    const x = g.primero, favicon = /favicon\.ico(\?|$)/.test(x.url);
    add('red', favicon ? 'AVISO' : 'FALLO', favicon ? 1 : 3, `HTTP ${x.estado} en ${rutaCorta(x.url)} (${x.tipo})`, { veces: g.n, fases: g.fases, captura: capturaDeFase(R, g.fases[0]) });
  }
  for (const g of agrupar(R.red.fallos, (x) => `${x.error} ${x.url}`)) {
    const x = g.primero, abortada = /ERR_ABORTED/.test(x.error);
    add('red', abortada ? 'AVISO' : 'FALLO', abortada ? 1 : 3, `Petición fallida (${x.error}) en ${rutaCorta(x.url)} (${x.tipo})`, { veces: g.n, fases: g.fases });
  }

  // 1 · tiempos
  const C = R.carga;
  if (C.estadoHttp == null && !C.malkevniaOk) add('tiempos', 'FALLO', 4, `La página no carga: ${pasoFallido('Carga')?.error || 'sin respuesta'}`);
  else if (C.estadoHttp >= 400) add('tiempos', 'FALLO', 4, `El documento responde HTTP ${C.estadoHttp}`);
  if (C.estadoHttp != null && !C.malkevniaOk) add('tiempos', 'FALLO', 4, `window.Malkevnia no aparece en ${seg(T.malkevnia)}`);
  if (C.malkevniaOk && C.apiEn == null) add('tiempos', 'FALLO', 3, 'window.Malkevnia existe pero no tiene teleport()');
  if (C.malkevniaOk && C.modulosEn == null) add('tiempos', 'AVISO', 2, `No se disparó malkevnia:modules en ${seg(T.modulos)}`);
  const fallidos = [C.modulosDetalle?.failed, C.modulosDetalle?.fallidos, C.apiFallidos].find((x) => Array.isArray(x) && x.length);
  if (fallidos) add('tiempos', 'FALLO', 3, `Módulos que no montaron: ${fallidos.join(', ')}`);
  if (C.compatMode === 'BackCompat') add('tiempos', 'AVISO', 1, 'La página se pinta en modo quirks (falta <!doctype html>)');

  // 2 · Three.js
  const T3 = R.three;
  if (C.malkevniaOk) {
    if (T3.peticiones.length !== 1) add('three', 'FALLO', 3, `three.module.js se pide ${T3.peticiones.length} veces: ${T3.peticiones.map((p) => rutaCorta(p.url)).join(' · ') || '—'}`);
    else if (T3.revision !== '160') add('three', 'FALLO', 3, `Three.js no es la 0.160.0, sino la revisión ${T3.revision}: ${rutaCorta(T3.peticiones[0].url)}`);
    const otras = T3.versiones.filter((v) => v !== '0.160.0');
    if (otras.length) add('three', 'FALLO', 3, `Se cargan otras versiones de three: ${otras.join(', ')}`);
    if (T3.avisoMultiples.length) add('three', 'FALLO', 3, `Aviso «Multiple instances of Three.js» (${T3.avisoMultiples.length}× · ${[...new Set(T3.avisoMultiples.map((a) => a.fase))].join(', ')})`);
  } else noProbado.add('three');

  // 2 · contextos WebGL
  const fin = R.contextos.final || R.modos.at(-1)?.ciclos.at(-1)?.contextos || R.contextos.arranque;
  if (fin) {
    const nave = fin.lista.find((x) => x.nave);
    const perdidas = fin.eventosPerdida.filter((e) => !e.voluntaria);
    if (perdidas.length) {
      const deNave = nave && perdidas.some((e) => e.id === nave.id);
      add('webgl', 'FALLO', deNave ? 4 : 3, `Se perdieron ${perdidas.length} contexto(s) WebGL sin que nadie los cerrara (webglcontextlost): ids ${perdidas.map((e) => e.id).join(', ')}${deNave ? ' · ¡incluido el de la nave!' : ''}`);
    }
    if (fin.fallidos.length) add('webgl', 'FALLO', 3, `getContext('webgl…') devolvió null ${fin.fallidos.length} vez/veces (${fin.fallidos.map((f) => f.canvas).join(' · ')})`);
    if (!nave && C.malkevniaOk) add('webgl', 'AVISO', 2, 'No se identificó el contexto de la nave (window.Malkevnia.renderer)');
  } else if (!C.malkevniaOk) noProbado.add('webgl');
  for (const m of R.modos) {
    const antes = m.contextosAntes;
    for (const ci of m.ciclos) {
      if (!ci.contextos || !antes) continue;
      if (ci.contextos.vivos > antes.vivos) add('webgl', 'FALLO', 3, `Tras salir de «${m.nombre}» (ciclo ${ci.n}) siguen vivos ${ci.contextos.vivos} contextos WebGL (antes de entrar: ${antes.vivos}; ${ci.contextos.fueraDom} con el canvas fuera del DOM, medido tras forzar la recolección)`, { captura: ci.capturaTras });
      if (ci.segundoPlano?.length) add('webgl', 'FALLO', 3, `Tras salir de «${m.nombre}» (ciclo ${ci.n}) el/los contexto(s) ${ci.segundoPlano.join(', ')} siguen dibujando en segundo plano`, { captura: ci.capturaTras });
    }
  }

  // 3 · arranque
  const A = R.arranque;
  if (!C.malkevniaOk) noProbado.add('arranque');
  else if (!A.pulsado) add('arranque', 'FALLO', 4, `No se pudo pulsar #go: ${pasoFallido('Arranque')?.error || 'desconocido'}`, { captura: A.capturaInicio });
  else {
    if (!A.inicioOculto) add('arranque', 'FALLO', 4, 'Tras pulsar #go la pantalla de inicio no desaparece', { captura: A.capturaABordo });
    if (!A.hudVisible) add('arranque', 'FALLO', 4, 'Tras pulsar #go no aparece el HUD (#room)', { captura: A.capturaABordo });
    if (A.esperaHabilitadoMs > 15e3) add('arranque', 'AVISO', 1, `#go tarda ${seg(A.esperaHabilitadoMs)} en habilitarse`);
    if (A.pausa) add('arranque', 'AVISO', 2, 'Nada más embarcar aparece la pantalla de pausa', { captura: A.capturaABordo });
  }

  // 4 · recorrido
  const salas = R.recorrido.salas;
  if (!A.pulsado) noProbado.add('recorrido');
  else if (!salas.length) add('recorrido', 'FALLO', 3, `No hay salas que recorrer: ${R.recorrido.errorLayout || 'layout.json vacío'}`);
  for (const s of salas) {
    const p = R.pasos.find((x) => x.nombre === `Recorrido: sala ${s.id}`);
    if (p && !p.ok) add('recorrido', 'FALLO', 3, `Sala ${s.id}: ${p.error}`, { captura: s.captura });
    if (s.spawn?.deducido) add('recorrido', 'AVISO', 1, `Sala ${s.id} sin spawn en layout.json (uso el centro)`);
    if (s.coincide === false) add('recorrido', 'AVISO', 2, `Sala ${s.id}: tras el teletransporte #room dice «${corta(s.etiquetaSala, 60)}» (esperaba «${s.nombre}»)`, { captura: s.captura });
    if (s.captura && s.coincide === null) add('recorrido', 'AVISO', 2, `Sala ${s.id}: #room no está visible tras el teletransporte`, { captura: s.captura });
    if (s.imagen && s.imagen.negro >= 0.97) add('recorrido', 'AVISO', 2, `Sala ${s.id}: la captura sale casi negra (${Math.round(s.imagen.negro * 100)} % de píxeles negros)`, { captura: s.captura });
    if (s.render && s.render.renders === 0 && s.render.ticks === 0) add('recorrido', 'FALLO', 4, `Sala ${s.id}: la nave no renderiza (${s.render.frames} frames en ${seg(s.render.ms)})`, { captura: s.captura });
    if (s.pausa) add('recorrido', 'AVISO', 2, `Sala ${s.id}: había una pantalla de pausa abierta`, { captura: s.captura });
  }
  const fpsVals = salas.map((s) => s.fps).filter(Number.isFinite).sort((a, b) => a - b);
  if (fpsVals.length >= 3) {
    const med = fpsVals[Math.floor(fpsVals.length / 2)];
    R.recorrido.fpsMediana = med;
    for (const s of salas) if (Number.isFinite(s.fps) && s.fps < med * 0.5) add('recorrido', 'AVISO', 1, `Sala ${s.id} va a ${num(s.fps)} fps, menos de la mitad que la mediana (${num(med)} fps)`, { captura: s.captura });
  }

  // 5 · HUD
  const H = R.hud, sol = new Map(), fue = new Map();
  for (const s of H.instantaneas) {
    for (const o of s.solapes) { const k = [o.a, o.b].sort().join(' ↔ '); if (!sol.has(k)) sol.set(k, { ...o, clave: k, momentos: [], captura: s.captura }); sol.get(k).momentos.push(s.momento); }
    for (const f of s.fuera) { if (!fue.has(f.nombre)) fue.set(f.nombre, { ...f, momentos: [], captura: s.captura }); fue.get(f.nombre).momentos.push(s.momento); }
    if (s.scrollW > s.vw + 1 && !H.scroll) H.scroll = { scrollW: s.scrollW, vw: s.vw, momento: s.momento, captura: s.captura };
  }
  H.solapes = [...sol.values()]; H.fuera = [...fue.values()];
  if (!H.instantaneas.length) noProbado.add('hud');
  for (const o of H.solapes) add('hud', 'FALLO', 2, `${o.a} se solapa con ${o.b} (${o.w}×${o.h} px; ${o.momentos.length === H.instantaneas.length ? 'siempre' : o.momentos.slice(0, 3).join(', ') + (o.momentos.length > 3 ? '…' : '')})`, { captura: o.captura });
  for (const f of H.fuera) add('hud', 'FALLO', 3, `${f.nombre} se sale del viewport (caja ${f.caja.x},${f.caja.y} ${f.caja.w}×${f.caja.h}; ventana ${H.instantaneas[0]?.vw}×${H.instantaneas[0]?.vh})`, { captura: f.captura });
  if (H.scroll) add('hud', 'FALLO', 3, `Hay scroll horizontal: scrollWidth ${H.scroll.scrollW} > innerWidth ${H.scroll.vw}`, { captura: H.scroll.captura });
  const E = R.entorno;
  if (R.perfil === 'movil' && E.innerWidth && E.screenW && E.innerWidth > E.screenW * 1.1) add('hud', 'FALLO', 3, `En móvil la página se maqueta a ${E.innerWidth} px de ancho en una pantalla de ${E.screenW} px (escala ×${num(E.escalaVisual, 2)}): ${R.carga.metaViewport == null ? 'falta <meta name="viewport" content="width=device-width">' : 'revisa <meta name="viewport" content="' + R.carga.metaViewport + '">'}; el HUD se ve diminuto`, { captura: R.arranque.capturaABordo });

  // 6 · modos
  if (!A.pulsado) noProbado.add('modos');
  for (const m of R.modos) {
    const principal = m.nombre === 'universo';
    const sevAbrir = principal ? 3 : 2, est = principal ? 'FALLO' : 'AVISO';
    if (m.noExiste) { add('modos', 'FALLO', 3, 'window.Malkevnia.openUniverse no existe'); continue; }
    const pm = R.pasos.find((x) => x.nombre === (principal ? 'Modos: universo' : `Modos: ${m.nombre}`));
    if (pm && !pm.ok) add('modos', est, sevAbrir, `«${m.nombre}»: el paso no terminó (${pm.error})`, { captura: m.ciclos.at(-1)?.captura2 || m.ciclos[0]?.captura });
    for (const ci of m.ciclos) {
      const ref = `«${m.nombre}»${m.ciclos.length > 1 ? ` (ciclo ${ci.n})` : ''}`;
      if (ci.error) add('modos', est, sevAbrir, `${ref}: ${m.llamada} lanza un error: ${corta(ci.error, 200)}`);
      else if (ci.panel) add('modos', est, sevAbrir, `${ref}: en vez de abrirse muestra un panel: «${corta(ci.panel, 140)}»`, { captura: capturaDeFase(R, 'modo:' + m.nombre) });
      else if (ci.abre === false) {
        if (ci.otroContenedor) add('modos', 'FALLO', sevAbrir, `${ref}: se abre a pantalla completa pero no en ${m.selector} (contenedor ${ci.otroContenedor.id ? '#' + ci.otroContenedor.id : ci.otroContenedor.clase || '?'})`);
        else add('modos', est, sevAbrir, `${ref}: no aparece ningún canvas a pantalla completa${m.selector ? ` en ${m.selector}` : ''} en ${seg(ci.abreMs)}${ci.errorAsync ? ` · error: ${corta(ci.errorAsync, 160)}` : ''}`);
      }
      if (ci.abre && ci.errorAsync) add('modos', est, sevAbrir, `${ref}: la promesa de ${m.llamada} se rechaza: ${corta(ci.errorAsync, 200)}`);
      if (ci.abre && ci.pinta === false) add('modos', est, sevAbrir, `${ref}: se abre pero ningún contexto WebGL dibuja en ${seg(ci.pintaMs)}`, { captura: ci.captura });
      if (ci.abre && ci.imagen && ci.imagen.negro >= 0.985) add('modos', 'AVISO', 2, `${ref}: la captura del modo sale casi negra (${Math.round(ci.imagen.negro * 100)} % negro)`, { captura: ci.captura });
      if (ci.abre && ci.render && ci.render.naveId != null && (ci.render.dibujos[ci.render.naveId] || 0) > 0 && Object.keys(ci.render.dibujos).some((k) => +k !== ci.render.naveId)) add('modos', 'AVISO', 2, `${ref}: la nave sigue dibujando debajo del modo (trabajo de GPU desperdiciado)`, { captura: ci.captura });
      if (ci.abre && ci.cerrado === false) add('modos', 'FALLO', 4, `${ref}: no se puede salir (ni con «Volver a la nave» ni con Escape)`, { captura: ci.captura2 });
      if (ci.abre && ci.cerrado && ci.salida === 'tecla Escape' && principal) add('modos', 'AVISO', 2, `${ref}: no hay botón visible «Volver a la nave»; solo se sale con Escape`, { captura: ci.captura });
      if (ci.cerrado && ci.contenedorQueda) add('modos', 'FALLO', 3, `${ref}: ${m.selector} sigue en el DOM tras salir`, { captura: ci.capturaTras });
      if (ci.cerrado && ci.naveDibuja === false) add('modos', 'FALLO', 4, `${ref}: al volver, la nave no vuelve a renderizar`, { captura: ci.capturaTras });
      if (ci.cerrado && ci.hud === false) add('modos', 'FALLO', 3, `${ref}: al volver no se ve el HUD (#room)`, { captura: ci.capturaTras });
    }
  }

  // 7 · paneles
  const PN = R.paneles;
  if (!A.pulsado) noProbado.add('paneles');
  else {
    const pp = R.pasos.find((x) => x.nombre === 'Paneles: showPanel');
    if (pp && !pp.ok) add('paneles', 'FALLO', 3, `Paneles: ${pp.error}`, { captura: PN.captura });
    if (PN.llamada) add('paneles', 'FALLO', 3, `showPanel lanza un error: ${corta(PN.llamada)}`);
    if (PN.api && PN.visible === false) add('paneles', 'FALLO', 3, 'Tras showPanel, #panel no se ve');
    if (PN.visible && PN.contenidoOk === false) add('paneles', 'AVISO', 2, `#panel no muestra el título/texto pedidos («${corta(PN.texto, 80)}»)`, { captura: PN.captura });
    if (PN.visible && PN.boton === null) add('paneles', 'FALLO', 3, '#panel no tiene botón para cerrarlo', { captura: PN.captura });
    if (PN.visible && PN.boton && PN.cerrado === false) add('paneles', 'FALLO', 3, `El botón «${PN.boton}» no cierra #panel`, { captura: PN.captura });
    if (PN.cerrado && PN.pausaTrasCerrar) add('paneles', 'AVISO', 2, 'Al cerrar el panel aparece la pantalla de pausa');
  }

  if (R.crash) add('tiempos', 'FALLO', 4, 'La página falló (crash) durante la prueba');
  if (R.errorFatal) add('tiempos', 'FALLO', 4, `Error del arnés: ${corta(R.errorFatal, 200)}`);
  if (R.recargas) add('modos', 'AVISO', 2, `Hubo que recargar la página ${R.recargas} vez/veces para seguir (los contadores se reiniciaron)`);

  P.sort((a, b) => b.sev - a.sev || (a.estado === b.estado ? 0 : a.estado === 'FALLO' ? -1 : 1));
  R.problemas = P;
  for (const [id] of COMPROBACIONES) {
    const ps = P.filter((p) => p.comprobacion === id);
    const estado = noProbado.has(id) && !ps.length ? 'NO PROBADO' : ps.some((p) => p.estado === 'FALLO') ? 'FALLO' : ps.length ? 'AVISO' : 'OK';
    R.comprobaciones[id] = { estado, nota: notaComprobacion(R, id, ps) };
  }
  R.analizado = true;
  return R;
}
function notaComprobacion(R, id, ps) {
  const n = (est) => ps.filter((p) => p.estado === est).length;
  const C = R.carga;
  switch (id) {
    case 'consola': return `${R.consola.filter((c) => c.tipo === 'error').length + R.excepciones.length} errores · ${R.consola.filter((c) => c.tipo === 'aviso').length} avisos`;
    case 'red': return `${R.red.http.length + R.red.fallos.length} fallidas de ${R.red.total}`;
    case 'tiempos': return C.malkevniaOk ? `Malkevnia ${seg(C.malkevniaEn)} · módulos ${C.modulosEn != null ? seg(C.modulosEn) : 'no'}` : 'no carga';
    case 'three': return `${R.three.peticiones.length} petición(es)${R.three.avisoMultiples.length ? ' · aviso de instancias' : ''}`;
    case 'webgl': { const f = R.contextos.final; return f ? `${f.creados} creados · ${f.vivos} vivos al final` : '—'; }
    case 'arranque': return R.arranque.pulsado ? `HUD en ${seg(R.arranque.hastaHudMs)}` : '—';
    case 'recorrido': return R.recorrido.salas.length ? `${R.recorrido.salas.filter((s) => s.captura).length}/${R.recorrido.nSalas ?? R.recorrido.salas.length} salas · mediana ${num(R.recorrido.fpsMediana ?? R.recorrido.salas[0]?.fps)} fps` : '—';
    case 'hud': return R.hud.instantaneas.length ? `${(R.hud.solapes || []).length} solapes · ${(R.hud.fuera || []).length} fuera${R.hud.scroll ? ' · scroll' : ''}` : '—';
    case 'modos': return R.modos.length ? R.modos.map((m) => `${m.nombre} ${m.ciclos.some((c) => c.abre) ? (m.ciclos.every((c) => !c.abre || (c.cerrado && c.naveDibuja !== false)) ? 'ok' : 'con fallos') : 'no abre'}`).join(' · ') + (R.modosExtra && !R.modosExtra.length ? ' · sin otros modos' : '') : '—';
    case 'paneles': return R.paneles.visible ? `visible · ${R.paneles.cerrado ? 'cierra' : 'no cierra'}` : '—';
    default: return n('FALLO') ? `${n('FALLO')} fallos` : '';
  }
}

/* ───────────────────────── informe ───────────────────────── */
const celda = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const enlace = (f) => (f ? `[${f}](${f})` : '—');
function fusionarProblemas(perfiles) {
  const m = new Map();
  for (const R of perfiles) for (const p of R.problemas) {
    const k = p.comprobacion + '|' + p.texto;
    if (!m.has(k)) m.set(k, { ...p, perfiles: [], capturas: [] });
    const g = m.get(k);
    g.perfiles.push(R.perfil);
    if (p.captura) g.capturas.push(p.captura);
  }
  return [...m.values()].sort((a, b) => b.sev - a.sev || (a.estado === b.estado ? 0 : a.estado === 'FALLO' ? -1 : 1) || b.perfiles.length - a.perfiles.length);
}
function generarMd(inf) {
  const L = [], perf = inf.perfiles;
  const nomP = (p) => (p === 'movil' ? 'móvil' : 'escritorio');
  L.push('# QA · La Malkevnia', '');
  L.push(`**URL:** ${inf.url} · **Fecha:** ${inf.fecha.replace('T', ' ').slice(0, 19)} UTC · **Arnés:** v${inf.arnes}${inf.opciones.rapido ? ' (--rapido)' : ''}${inf.parcial ? ' · **INFORME PARCIAL (interrumpido)**' : ''}`);
  L.push(`**Duración:** ${perf.map((R) => `${nomP(R.perfil)} ${dur(R.duracionMs ?? 0)}`).join(' · ')} · total ${dur(inf.duracionMs)} · **Navegador:** ${perf[0]?.entorno.navegador || '?'} con WebGL por SwiftShader (los FPS no representan un equipo real; sirven para comparar salas)`, '');
  L.push(`| Comprobación | ${perf.map((R) => R.etiqueta).join(' | ')} |`, `|---|${perf.map(() => '---').join('|')}|`);
  for (const [id, titulo] of COMPROBACIONES) L.push(`| ${titulo} | ${perf.map((R) => { const c = R.comprobaciones[id] || {}; return `**${c.estado || '—'}**${c.nota ? ' · ' + celda(c.nota) : ''}`; }).join(' | ')} |`);
  const probs = fusionarProblemas(perf), fallos = probs.filter((p) => p.estado === 'FALLO').length;
  L.push('', `### Problemas, de más a menos graves (${fallos} fallos, ${probs.length - fallos} avisos)`, '');
  if (!probs.length) L.push('Ninguno.');
  const MAX = 15;
  probs.slice(0, MAX).forEach((p, i) => {
    const caps = [...new Set(p.capturas)].slice(0, 2);
    L.push(`${i + 1}. **${p.estado} · ${SEV[p.sev]}** · ${p.perfiles.map(nomP).join(' + ')} · ${celda(p.texto)}${p.veces > 1 ? ` (×${p.veces})` : ''}${caps.length ? ` → ${caps.map(enlace).join(', ')}` : ''}`);
  });
  if (probs.length > MAX) L.push(`${MAX + 1}. …y ${probs.length - MAX} más (todos en el detalle de cada perfil).`);
  L.push('', `Reproducir: \`node qa.mjs ${inf.url}${inf.opciones.solo ? ' --solo ' + inf.opciones.solo : ''}${inf.opciones.rapido ? ' --rapido' : ''}\``, '');

  for (const R of perf) {
    L.push('---', '', `## ${R.etiqueta} · ${dur(R.duracionMs ?? 0)}`, '');
    const E = R.entorno, C = R.carga;
    L.push(`Ventana ${E.innerWidth ?? '?'}×${E.innerHeight ?? '?'} CSS px · pantalla ${E.screenW ?? '?'}×${E.screenH ?? '?'} · DPR ${E.dpr ?? '?'}${E.escalaVisual && E.escalaVisual !== 1 ? ` · escala visual ×${num(E.escalaVisual, 2)}` : ''} · táctil: ${E.tactil ? 'sí' : 'no'} · WebGL: ${E.webgl || '?'}`, '');
    if (R.errorFatal) L.push('**Error del arnés:**', '```', R.errorFatal, '```', '');
    if (R.problemas.length) {
      L.push('### Problemas de este perfil', '');
      for (const p of R.problemas) L.push(`- **${p.estado} · ${SEV[p.sev]}** · [${p.comprobacion}] ${celda(p.texto)}${p.veces > 1 ? ` (×${p.veces})` : ''}${p.fases?.length ? ` · fase: ${p.fases.join(', ')}` : ''}${p.captura ? ' → ' + enlace(p.captura) : ''}`);
      L.push('');
    }
    // 1
    L.push('### 1 · Carga', '');
    L.push(`Documento HTTP ${C.estadoHttp ?? '—'} · DOMContentLoaded ${seg(C.dcl)} · load ${seg(C.load)} · **window.Malkevnia ${seg(C.malkevniaEn)}** (teleport ${seg(C.apiEn)}) · **malkevnia:modules ${C.modulosEn != null ? seg(C.modulosEn) : 'no se disparó'}**${C.modulosDetalle ? ` · detalle \`${celda(JSON.stringify(C.modulosDetalle)).slice(0, 200)}\`` : ''} · modo ${C.compatMode === 'BackCompat' ? '**quirks**' : 'estándar'} · meta viewport: ${C.metaViewport ? '`' + C.metaViewport + '`' : '**no hay**'}`, '');
    if (C.apiClaves?.length) L.push(`API expuesta en window.Malkevnia: \`${C.apiClaves.join('`, `')}\``, '');
    const errs = agrupar([...R.excepciones.map((x) => ({ ...x, texto: '[excepción] ' + x.texto })), ...R.consola.filter((c) => c.tipo === 'error')]);
    L.push(`**Errores de consola (${R.consola.filter((c) => c.tipo === 'error').length + R.excepciones.length}, ${errs.length} distintos)**`, '');
    if (!errs.length) L.push('Ninguno.');
    for (const g of errs) L.push(`- ${g.n > 1 ? `×${g.n} ` : ''}\`${celda(corta(g.texto, 300))}\`${g.url ? ` — ${g.url}` : ''} · fase: ${g.fases.join(', ')}`);
    const avs = agrupar(R.consola.filter((c) => c.tipo === 'aviso'));
    L.push('', `**Avisos de consola (${R.consola.filter((c) => c.tipo === 'aviso').length}, ${avs.length} distintos)**`, '');
    if (!avs.length) L.push('Ninguno.');
    for (const g of avs) L.push(`- ${g.n > 1 ? `×${g.n} ` : ''}\`${celda(corta(g.texto, 300))}\`${g.url ? ` — ${g.url}` : ''} · fase: ${g.fases.join(', ')}`);
    const red = [...R.red.http.map((x) => ({ ...x, texto: `HTTP ${x.estado} ${x.url}` })), ...R.red.fallos.map((x) => ({ ...x, texto: `${x.error} ${x.url}` }))];
    L.push('', `**Peticiones fallidas (${red.length} de ${R.red.total})**`, '');
    if (!red.length) L.push('Ninguna.');
    for (const g of agrupar(red)) L.push(`- ${g.n > 1 ? `×${g.n} ` : ''}${celda(g.texto)} (${g.primero.tipo}) · fase: ${g.fases.join(', ')}`);
    // 2
    const T3 = R.three;
    L.push('', '### 2 · Three.js y contextos WebGL', '');
    L.push(`three.module.js pedido **${T3.peticiones.length}** vez/veces${T3.peticiones.length ? ': ' + T3.peticiones.map((p) => '`' + p.url + '`').join(', ') : ''} · versiones de three en las URLs: ${T3.versiones.join(', ') || '—'} · \`__THREE__\` = ${T3.revision ?? '—'} · aviso «Multiple instances of Three.js»: ${T3.avisoMultiples.length ? '**sí** (' + T3.avisoMultiples.length + ')' : 'no'}`, '');
    const cf = R.contextos.final || R.contextos.arranque;
    if (cf) {
      L.push(`Contextos WebGL creados: **${cf.creados}** · vivos al final: **${cf.vivos}** (${cf.enDom} en el DOM, ${cf.fueraDom} con el canvas fuera del DOM) · perdidos sin querer: ${cf.perdidos} · cerrados a propósito (loseContext): ${cf.cerrados ?? 0} · liberados por el recolector: ${cf.liberados} · getContext fallidos: ${cf.fallidos.length} (estado medido tras forzar la recolección de basura)`, '');
      L.push('| id | tipo | canvas | creado por | a los | llamadas de dibujo | estado final |', '|---|---|---|---|---|---|---|');
      for (const x of cf.lista) L.push(`| ${x.id}${x.nave ? ' (nave)' : ''} | ${x.tipo} | ${celda(x.canvas)} | ${celda(x.origen.map(rutaCorta).join(' ← ') || '—')} | ${seg(x.t)} | ${x.dibujos} | ${x.estado}${x.cerradoVoluntario != null && x.estado !== 'cerrado' ? ' (antes cerrado a propósito)' : ''} |`);
      L.push('');
    }
    const filasModo = R.modos.flatMap((m) => m.ciclos.filter((c) => c.contextos).map((c) => `| ${m.nombre} · ciclo ${c.n} | ${m.contextosAntes?.vivos ?? '—'} | ${c.contextos.vivos} | ${c.contextos.fueraDom} | ${c.segundoPlano?.length ? c.segundoPlano.join(', ') : 'ninguno'} |`));
    if (filasModo.length) L.push('| Tras volver de… | vivos antes de entrar | vivos después | canvas fuera del DOM | siguen dibujando |', '|---|---|---|---|---|', ...filasModo, '');
    // 3
    const A = R.arranque;
    L.push('### 3 · Arranque', '');
    L.push(A.pulsado ? `#go visible y habilitado tras ${seg(A.esperaHabilitadoMs)} · pulsado con ${A.via} · inicio oculto: ${A.inicioOculto ? 'sí' : '**no**'} · HUD visible: ${A.hudVisible ? 'sí' : '**no**'} en ${seg(A.hastaHudMs)} · pointer lock: ${A.pointerLock ? 'sí' : 'no (normal en headless)'} · pausa al entrar: ${A.pausa ? '**sí**' : 'no'} · capturas: ${enlace(A.capturaInicio)}, ${enlace(A.capturaABordo)}` : `No se llegó a pulsar #go. ${enlace(A.capturaInicio)}`, '');
    // 4
    L.push('### 4 · Recorrido', '');
    if (R.recorrido.layoutUrl) L.push(`layout.json: ${R.recorrido.layoutUrl} · ${R.recorrido.nSalas ?? 0} salas · espera ${seg(T.sala)} tras cada teletransporte · FPS = requestAnimationFrame durante ${seg(T.fps)}`, '');
    if (R.recorrido.errorLayout) L.push(`**No se pudo leer layout.json:** ${R.recorrido.errorLayout}`, '');
    if (R.recorrido.salas.length) {
      L.push('| sala | spawn (x, z, yaw) | #room muestra | coincide | #prompt | FPS | dibujo de la nave | captura |', '|---|---|---|---|---|---|---|---|');
      for (const s of R.recorrido.salas) {
        const r = s.render, naveDib = r && r.naveId != null ? r.dibujos[r.naveId] || 0 : null;
        L.push(`| ${s.id} | ${s.spawn ? `${s.spawn.x}, ${s.spawn.z}, ${num(s.spawn.yaw, 2)}${s.spawn.deducido ? ' (centro)' : ''}` : '—'} | ${celda(s.etiquetaSala ?? '—')} | ${s.coincide == null ? '—' : s.coincide ? 'sí' : '**no**'} | ${celda(s.prompt ?? '—')} | ${num(s.fps)} | ${naveDib != null ? `${naveDib} llamadas` : r?.renders != null ? `${r.renders} render()` : '—'} | ${enlace(s.captura)} |`);
      }
      L.push('');
    }
    // 5
    const H = R.hud;
    L.push('### 5 · HUD', '');
    const h0 = H.instantaneas[0];
    if (h0) {
      L.push(`Ventana ${h0.vw}×${h0.vh} · scrollWidth ${h0.scrollW}${H.scroll ? ' · **scroll horizontal**' : ' · sin scroll horizontal'} · ${H.instantaneas.length} instantáneas (al embarcar y en cada sala)`, '');
      L.push('| elemento | grupo | visible | caja al embarcar (x, y, ancho×alto) |', '|---|---|---|---|');
      const nombres = [...new Set(H.instantaneas.flatMap((s) => s.items.map((i) => i.nombre)))];
      for (const nm of nombres) {
        const vistas = H.instantaneas.map((s) => s.items.find((i) => i.nombre === nm)).filter(Boolean);
        const nVis = vistas.filter((i) => i.visible).length, c = (h0.items.find((i) => i.nombre === nm) || vistas.find((i) => i.caja) || {}).caja;
        L.push(`| ${celda(nm)} | ${vistas[0]?.grupo || ''} | ${vistas[0]?.existe === false ? 'no existe' : `${nVis}/${vistas.length}`} | ${c ? `${Math.round(c.x)}, ${Math.round(c.y)}, ${Math.round(c.w)}×${Math.round(c.h)}` : '—'} |`);
      }
      L.push('', `Solapes: ${H.solapes?.length ? H.solapes.map((o) => `${o.a} ↔ ${o.b} (${o.w}×${o.h} px, ${enlace(o.captura)})`).join(' · ') : 'ninguno'}`, '');
      L.push(`Fuera del viewport: ${H.fuera?.length ? H.fuera.map((f) => `${f.nombre} (${enlace(f.captura)})`).join(' · ') : 'nada'}`, '');
    } else L.push('No se pudo medir.', '');
    // 6
    L.push('### 6 · Modos', '');
    for (const m of R.modos) {
      if (m.noExiste) { L.push(`- **${m.nombre}**: ${m.llamada} no existe.`); continue; }
      L.push(`- **${m.nombre}** · \`${m.llamada}\`${m.selector ? ` · contenedor esperado ${m.selector}` : ''} · contextos vivos antes: ${m.contextosAntes?.vivos ?? '—'}`);
      for (const c of m.ciclos) {
        const partes = [];
        if (c.error) partes.push(`error: ${celda(corta(c.error, 200))}`);
        if (c.panel) partes.push(`muestra un panel: «${celda(corta(c.panel, 140))}»`);
        if (c.abre === false && !c.panel && !c.error) partes.push(`**no se abre** en ${seg(c.abreMs)}`);
        if (c.abre) {
          partes.push(`abre en ${seg(c.abreMs)} (${c.overlay?.id ? '#' + c.overlay.id : c.overlay?.clase || '?'}, canvas ${c.overlay?.canvas?.w}×${c.overlay?.canvas?.h})`);
          partes.push(`dibuja: ${c.pinta ? `sí (a los ${seg(c.pintaMs)})` : '**no**'}`);
          if (c.render) partes.push(`${num(c.render.fps)} fps dentro`);
          if (c.cambio != null) partes.push(`cambio entre capturas ${num(c.cambio * 100, 2)} %`);
          if (c.captura) partes.push(enlace(c.captura));
          partes.push(`salida: ${c.cerrado ? `${c.salida}${c.salidaIntentos > 1 ? ` (intento ${c.salidaIntentos})` : ''}` : '**no se pudo salir**'}`);
          if (c.cerrado) {
            partes.push(`contenedor eliminado: ${c.contenedorQueda ? '**no**' : m.selector ? 'sí' : '—'}`);
            partes.push(`nave vuelve a dibujar: ${c.naveDibuja ? 'sí' : '**no**'}${c.tras ? ` (${num(c.tras.fps)} fps${c.tras.naveId != null ? `, ${c.tras.dibujos[c.tras.naveId] || 0} llamadas de dibujo en ${seg(c.tras.ms)}` : ''})` : ''}`);
            if (c.cambioTras != null) partes.push(`cambio entre capturas ${num(c.cambioTras * 100, 2)} %`);
            if (c.capturaTras) partes.push(enlace(c.capturaTras));
            partes.push(`contextos vivos: ${c.contextos?.vivos ?? '—'}`);
          }
          if (c.captura2) partes.push(`atascado: ${enlace(c.captura2)}`);
        }
        L.push(`  - ciclo ${c.n}: ${partes.join(' · ')}`);
      }
    }
    if (R.modosExtra) L.push(R.modosExtra.length ? `- Otros modos encontrados en window.Malkevnia: ${R.modosExtra.map((m) => '`' + m.ruta + '`').join(', ')}${R.modosExtraOmitidos ? ' (no probados por --rapido)' : ''}` : '- No hay otros modos expuestos en window.Malkevnia (se buscan funciones como openFlight, descend, vuelo…).');
    L.push('');
    // 7
    const PN = R.paneles;
    L.push('### 7 · Paneles', '');
    L.push(PN.api == null ? 'No probado.' : !PN.api ? 'window.Malkevnia.showPanel no existe.' : `showPanel('QA','Prueba','Texto') → #panel visible: ${PN.visible ? 'sí' : '**no**'} · contenido: ${PN.contenidoOk ? 'correcto' : `**«${celda(PN.texto ?? '')}»**`} · botón: ${PN.boton ? '«' + PN.boton + '»' : '**ninguno**'} · se cierra: ${PN.cerrado ? 'sí' : '**no**'} · HUD después: ${PN.hudTrasCerrar ? 'visible' : '**no visible**'} · ${enlace(PN.captura)}`, '');
    // pasos
    L.push('<details><summary>Pasos del arnés y tiempos</summary>', '', '| paso | resultado | tiempo |', '|---|---|---|');
    for (const p of R.pasos) L.push(`| ${celda(p.nombre)} | ${p.ok ? 'ok' : '**' + celda(p.error) + '**'} | ${seg(p.ms)} |`);
    L.push('', '</details>', '');
  }
  return L.join('\n');
}
function escribirInforme(resultados, parcial = false) {
  for (const R of resultados) if (!R.analizado) { try { analizar(R); } catch (e) { R.errorAnalisis = String(e?.stack || e); } }
  const inf = { arnes: VERSION_ARNES, url: opt.url, fecha: new Date().toISOString(), opciones: { solo: opt.solo, rapido: opt.rapido }, parcial, duracionMs: Date.now() - t00, salida: OUT, perfiles: resultados };
  writeFileSync(path.join(OUT, 'informe.json'), JSON.stringify(inf, null, 1));
  writeFileSync(path.join(OUT, 'informe.md'), generarMd(inf));
  return inf;
}

/* ───────────────────────── principal ───────────────────────── */
const resultados = [];
let escrito = false;
process.on('SIGINT', () => { if (!escrito) { try { escribirInforme(resultados, true); console.log(`\nInforme parcial en ${OUT}`); } catch {} } process.exit(130); });
log(`QA de La Malkevnia · ${opt.url} · salida en ${OUT}${opt.rapido ? ' · modo rápido' : ''}`);
for (const p of opt.solo ? [opt.solo] : ['escritorio', 'movil']) await ejecutarPerfil(p, resultados);
const inf = escribirInforme(resultados);
escrito = true;
console.log('\nResumen');
for (const [id, titulo] of COMPROBACIONES) console.log(`  ${titulo.padEnd(44)} ${resultados.map((R) => `${R.perfil}: ${(R.comprobaciones[id]?.estado || '—').padEnd(10)}`).join('  ')}`);
const totalFallos = resultados.reduce((n, R) => n + R.problemas.filter((p) => p.estado === 'FALLO').length, 0);
console.log(`\n${totalFallos} fallos · informe: ${path.join(OUT, 'informe.md')} · ${dur(inf.duracionMs)}`);
process.exitCode = totalFallos ? 1 : 0;

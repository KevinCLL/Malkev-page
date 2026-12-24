// paneles.mjs · ¿Qué programas SUYOS compila Chrome a la vista al entrar en un viaje de la nave? No son los de three: son los que usa para pintar y fundir los paneles de HTML
// (cristal esmerilado, esquinas redondas, avisos que aparecen). Mientras compila uno, la tarjeta no enseña fotogramas, aunque la página vaya libre.
//   xvfb-run -a -s "-screen 0 1400x900x24" node paneles.mjs <carpeta de la nave construida> [viaje …] [--mira 8] [--css "…"] [--foto f.png] [--traza f.json] [--tam 1280x720]
// Viajes: embarcar, atlas, sistema, orbitas, paseo, superficie, universo, vuelo. Sin ninguno, los mira todos (un minuto cada uno).
// --css añade estilos: para esconder un panel y ver si la cuenta baja.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const requiere = createRequire(import.meta.url), playwright = () => { try { return requiere('playwright'); } catch { return requiere(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } };
const args = process.argv.slice(2), op = {}; for (let i = 0; i < args.length;) if (args[i].startsWith('--')) op[args[i].slice(2)] = args.splice(i, 2)[1]; else i++;
const TODOS = ['embarcar', 'atlas', 'sistema', 'orbitas', 'paseo', 'superficie', 'universo', 'vuelo'], RAIZ = path.resolve(args[0] || '.'), VIAJES = args.length > 1 ? args.slice(1) : TODOS, MIRA = +(op.mira || 8), [W, H] = (op.tam || '1280x720').split('x').map(Number);
if (!fs.existsSync(path.join(RAIZ, 'unificada/capa.js'))) { console.error('Hace falta la carpeta de una nave construida (la que deja construir.py).'); process.exit(2); }
if (process.platform === 'linux' && !process.env.DISPLAY) { console.error('En Linux hace falta una ventana: xvfb-run -a -s "-screen 0 1400x900x24" node paneles.mjs …'); process.exit(2); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(RAIZ, u), (e, d) => {
  r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' }); if (e) return r.end();
  if (u.endsWith('unificada/capa.js')) { d = String(d).replace(/(export default async function \w+\(N\) \{)/, '$1 globalThis.__N = N;'); }
  r.end(d); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));

// Lo que se hace antes de cargar: sin ratón atrapado (sin ventana de verdad inventa movimientos) y con un solo píxel de 3D, que aquí da igual y por software tarda mucho.
const antes = () => {
  Element.prototype.requestPointerLock = function () {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch {}
  const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
  G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {};
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
  // Quién aparece y cuándo, para poder decir qué panel ha sido.
  const cosas = (window.__aparece = []), nombre = (e) => (e.id ? '#' + e.id : e.classList?.length ? '.' + [...e.classList].slice(0, 2).join('.') : e.localName), apunta = (e, por) => { if (e.nodeType === 1 && !/^(script|style|link|head|canvas)$/.test(e.localName)) cosas.push([performance.now(), nombre(e), por]); };
  addEventListener('transitionrun', (e) => apunta(e.target, e.propertyName), true); addEventListener('animationstart', (e) => apunta(e.target, 'animación'), true);
  addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) if (m.type === 'childList') for (const n of m.addedNodes) apunta(n, 'nuevo'); else apunta(m.target, m.attributeName); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'class'] }));
};
const entrar = async ([viaje, mira]) => {
  const M = window.Malkevnia, espera = (ms) => new Promise((r) => setTimeout(r, ms)); let ok; const listo = new Promise((r) => { ok = r; });
  addEventListener('malkevnia:modeready', () => ok(true), { once: true }); window.__t0 = performance.now(); performance.mark('px-sale');
  if (viaje === 'embarcar') { document.getElementById('go').click(); ok(true); } else if (viaje === 'atlas') M.exoticos.abrir(); else if (viaje === 'universo') M.openUniverse();
  else if (viaje === 'vuelo') globalThis.__N.interact.find((i) => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run(); else M.bus.emit('destino', { modo: viaje, id: null });
  const bien = await Promise.race([listo, espera(45000)]), cortina = document.getElementById('fade'), tapa = () => (viaje !== 'embarcar' && cortina?.style.opacity > 0.9) || [...document.querySelectorAll('.mkc:not(.mkc-dentro)')].some((e) => !e.classList.contains('mkc-fuera') && getComputedStyle(e).opacity > 0.9 && e.offsetWidth);
  window.__listo = performance.now(); while (tapa() && performance.now() - window.__listo < 20000) await espera(2); window.__t1 = performance.now(); performance.mark('px-abre'); await espera(mira * 1000); performance.mark('px-fin');
  return { bien: !!bien, tarda: window.__t1 - window.__t0, listo: window.__listo - window.__t0, aparece: window.__aparece.filter((x) => x[0] >= window.__t0 - 50).map((x) => [x[0] - window.__t1, x[1], x[2]]) };
};
const programas = (ev) => { // los «shader_compile» de Skia desde que se abre la cortina, con su duración y si fue al pintar un panel o al componer la pantalla
  const T1 = ev.filter((e) => e.name === 'px-abre').at(-1)?.ts, por = new Map(), pilas = new Map(), sale = [];
  for (const e of ev.filter((e) => e.ts).sort((a, b) => a.ts - b.ts)) {
    const k = e.pid + ':' + e.tid, l = por.get(k) || por.set(k, []).get(k), q = pilas.get(k) || pilas.set(k, []).get(k);
    if (e.ph === 'X') l.push([e.ts, e.ts + (e.dur || 0), e.name]); else if (e.ph === 'B') q.push(e); else if (e.ph === 'E' && q.length) { const b = q.pop(); l.push([b.ts, e.ts, b.name]); }
  }
  for (const l of por.values()) for (const [a, b, n] of l) if (n === 'shader_compile') sale.push({ t: (a - T1) / 1000, ms: (b - a) / 1000, pinta: l.some(([x, y, m]) => x <= a && y >= b && /DoEndRaster/.test(m)) });
  return sale.sort((a, b) => a.t - b.t);
};

const CAT = ['toplevel', 'gpu', 'viz', 'skia.gpu', 'disabled-by-default-skia.shaders', 'blink.user_timing'], s = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
for (const viaje of VIAJES) {
  const b = await playwright().chromium.launch({ headless: false, ...(process.platform === 'win32' ? { channel: 'chrome' } : {}), args: [...(process.platform === 'linux' ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const p = await (await b.newContext({ viewport: { width: W, height: H }, locale: 'es-ES' })).newPage(); await p.route(/googleapis|gstatic|malkevnia\.com/, (r) => r.abort());
    p.on('pageerror', (e) => console.log('   error de la página: ' + e.message.slice(0, 200))); await p.addInitScript(antes); await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?intro=0`, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.loaded || window.Malkevnia?.preparada, null, { timeout: 60000 }); await p.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 45000))]));
    if (viaje !== 'embarcar') { await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 45000 }); await p.waitForTimeout(4000); } // ya a bordo, y con sus propios paneles vistos if (op.css) await p.addStyleTag({ content: op.css });
    await b.startTracing(p, { categories: CAT }); const d = await p.evaluate(entrar, [viaje, MIRA]), crudo = (await b.stopTracing()).toString(); if (op.traza) fs.writeFileSync(op.traza, crudo); if (op.foto) await p.screenshot({ path: op.foto });
    const l = programas(JSON.parse(crudo).traceEvents), vista = l.filter((x) => x.t > 0), suma = (l) => Math.round(l.reduce((n, x) => n + x.ms, 0));
    console.log(`■ ${viaje}${d.bien ? ` · listo a los ${s(d.listo)} s, y la cortina se abre a los ${s(d.tarda)}` : ' · NO se ha abierto en 45 s'} · detrás de la cortina: ${l.length - vista.length} · a la vista: ${vista.length} programas, ${suma(vista)} ms`);
    const golpes = []; for (const x of vista) { const g = golpes.at(-1); if (g && x.t - g.at(-1).t - g.at(-1).ms < 120) g.push(x); else golpes.push([x]); }
    for (const g of golpes) { const quien = [...new Set(d.aparece.filter(([t]) => t > g[0].t - 160 && t <= g.at(-1).t + 5).map((x) => `${x[1]} (${x[2]})`))]; console.log(`   a los ${s(g[0].t)} s: ${g.length} en ${Math.round(g.at(-1).t + g.at(-1).ms - g[0].t)} ms · ${g.filter((x) => x.pinta).length} al pintar y ${g.filter((x) => !x.pinta).length} al componer${quien.length ? ' · justo antes aparece ' + quien.slice(0, 7).join(', ') + (quien.length > 7 ? ` y ${quien.length - 7} más` : '') : ''}`); }
  } finally { await b.close(); }
}
srv.close(); process.exit(0);

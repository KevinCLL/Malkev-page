// Qué tiene parada a la tarjeta al llegar al primer mundo, dentro de la nave: traza de Chrome, pensada para Windows, donde se ve qué compila Direct3D y en qué hilo.
//   node traza.mjs <carpeta de la nave> [variante…]        variantes: tal-cual · sin-cristal (sin desenfoque de fondo) · sin-avisos · todo (pinta entero: sin esto, cada dibujo de WebGL toca un solo píxel)
// En un Windows de GitHub: el flujo que montaba la nave y lanzaba esto está en 035dec4 (.github/workflows/universo-nave-windows.yml); da para dos variantes en media hora.
// Lo que salió con la 1.9 a medias (24-12-2026): la ficha y el aviso, con su desenfoque, le cuestan a la tarjeta 24 ms al llegar. Los parones de 0,2 s eran de fenómenos.
// Lista lo que ocupa más de MIN=20 ms en cada hilo, con la hora desde que se llega (negativo: antes). Los tiempos de una máquina sin tarjeta solo sirven para comparar variantes entre sí.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const [dir, ...pedidas] = process.argv.slice(2), variantes = pedidas.length ? pedidas : ['tal-cual'], MIN = +(process.env.MIN || 20), win = process.platform === 'win32';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(e ? '' : d); }); }).listen(0);
await new Promise((r) => srv.on('listening', r)); const base = `http://localhost:${srv.address().port}/index.html?intro=0`;
const args = ['--ignore-gpu-blocklist', '--enable-gpu', ...(win ? [`--use-angle=${process.env.ANGLE || 'd3d11-warp'}`] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])];
for (const v of variantes) {
  const b = await chromium.launch({ channel: win ? 'chrome' : undefined, args, headless: true }), cx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }), pg = await cx.newPage();
  pg.on('pageerror', (e) => console.log('  excepción', e.message.slice(0, 200)));
  await pg.addInitScript((punto) => {
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); localStorage.setItem('malkevnia.fenomenos.v1', JSON.stringify({ clima: false })); } catch { /* sin almacenamiento */ }
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 16 });       // como en un ordenador grande: los siete mundos se compilan por adelantado
    window.__linea = []; let f = 0; const raf = (t) => { if (f && t - f > 60) __linea.push([t, t - f]); f = t; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    if (!punto) return; const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(); window.__punto = false;
    const pon = (gl) => { if (__punto) { enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); vistos.add(gl); } }; G.disable = function (q) { if (!(q === T && __punto && vistos.has(this))) disable.call(this, q); }; G.scissor = function (...a) { if (!(__punto && vistos.has(this))) scissor.apply(this, a); };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const g = G[k]; G[k] = function (...a) { pon(this); return g.apply(this, a); }; }
  }, v !== 'todo');
  await pg.goto(base, { waitUntil: 'load', timeout: 120000 }); await pg.waitForFunction(() => window.Malkevnia?.loaded || window.Malkevnia?.preparada, null, { timeout: 180000 });
  await pg.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 170000))])); await pg.evaluate(() => { window.__punto = true; }); await pg.click('#go'); await pg.waitForTimeout(3000);
  if (v === 'sin-cristal') await pg.addStyleTag({ content: '*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' });
  if (v === 'sin-avisos') await pg.addStyleTag({ content: '.lg-avisos,#mk-toasts{display:none!important}' });
  await pg.evaluate(() => { const M = window.Malkevnia, B = M.bus, on = (e, f) => (M.on ? M.on(e, f) : B.on(e, f)); window.__h = { abre: performance.now() }; on('modeready', (d) => { __h.cortina = performance.now(); window.__u = d.instancia || M.modos?.instancia; try { __u.setPixelRatio(0.5); } catch { /* otra versión */ } }); on('jump', () => { __h.salto ??= performance.now(); }); on('planet', () => { if (!__h.llega) { __h.llega = performance.now(); performance.mark('llega'); } }); M.openUniverse(); });
  await pg.waitForFunction(() => window.__h.salto, null, { timeout: 180000 }); await pg.waitForFunction(() => { const s = (window.__u || window.Malkevnia.modos?.instancia)?._state?.(); return window.__h.llega || (s?.travel && s.travel.t > s.travel.turn + s.travel.dur * 0.55); }, null, { timeout: 180000 });
  await b.startTracing(pg, { categories: ['__metadata', 'toplevel', 'gpu', 'gpu.angle', 'viz', 'cc', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-skia.shaders'] });
  await pg.waitForFunction(() => window.__h.llega, null, { timeout: 180000 }); await pg.waitForTimeout(5000); const buf = await b.stopTracing(), h = await pg.evaluate(() => ({ h: __h, l: __linea }));
  if (process.env.CRUDO) fs.writeFileSync(`${process.env.CRUDO}-${v}.json`, buf);
  const ev = JSON.parse(buf.toString()).traceEvents, hilos = new Map(), procesos = new Map(); for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); }
  const marca = ev.filter((e) => e.name === 'llega').pop(); if (!marca) { console.log('sin marca de llegada'); await b.close(); continue; } const T0 = marca.ts, ms = (x) => Math.round(x / 1000);
  const pilas = new Map(), todos = []; for (const e of ev.filter((e) => e.ts).sort((a, c) => a.ts - c.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') todos.push({ ...e, dur: e.dur || 0 }); else if (e.ph === 'B') (pilas.get(k) || pilas.set(k, []).get(k)).push(e); else if (e.ph === 'E') { const o = pilas.get(k)?.pop(); if (o) todos.push({ ...o, args: { ...o.args, ...e.args }, dur: e.ts - o.ts }); } }
  const de = (e) => hilos.get(e.pid + ':' + e.tid) || '?', util = todos.filter((e) => e.ts > T0 - 1.2e6 && e.ts < T0 + 4.5e6);
  console.log(`\n== ${v} · cortina ${Math.round(h.h.cortina - h.h.abre)} ms · salto ${Math.round(h.h.salto - h.h.abre)} · llega ${Math.round(h.h.llega - h.h.abre)} · fotogramas tarde desde la llegada: ${h.l.filter((x) => x[0] > h.h.llega - 300).map((x) => `${Math.round(x[1])}@${Math.round(x[0] - h.h.llega)}`).join(' ') || 'ninguno'}`);
  const dx = util.filter((e) => /D3DCompile|CompileShader|compileToBinary|HLSL|GrGLProgram|SkSL|createProgram/i.test(e.name)), por = {}; for (const e of dx) (por[`${e.name} en ${de(e)}`] ||= []).push(e);
  for (const [k, l] of Object.entries(por)) console.log(`  ${k}: ${l.length}, ${ms(l.reduce((a, e) => a + e.dur, 0))} ms; ${l.sort((a, c) => a.ts - c.ts).filter((e) => e.dur > 4000).slice(0, 24).map((e) => `${ms(e.dur)}@${ms(e.ts - T0)}`).join(' ')}`);
  for (const hilo of ['CrGpuMain', 'CrRendererMain', 'VizCompositorThread']) {
    const l = util.filter((e) => de(e) === hilo && e.dur >= MIN * 1000).sort((a, c) => a.ts - c.ts || c.dur - a.dur); if (!l.length) continue; console.log(`  ${hilo}:`); let fin = 0;
    for (const e of l) { if (e.ts < fin) continue; fin = e.ts + e.dur; const dentro = util.filter((q) => q !== e && q.pid === e.pid && q.tid === e.tid && q.ts >= e.ts && q.ts + q.dur <= fin + 1 && q.dur > e.dur * 0.3 && !/^(Scheduler::RunTask|GpuChannel::ExecuteDeferredRequest|CommandBuffer::Flush|CommandBufferStub::OnAsyncFlush|CommandBufferService:PutChanged|ThreadPool|RunTask|FunctionCall|TimerFire)$/.test(q.name)).sort((a, c) => a.ts - c.ts || c.dur - a.dur), texto = (q) => `${q.name.replace(/^ThreadControllerImpl::RunTask.*/, 'tarea')}${q.args?.src_func ? ' ' + q.args.src_func : ''}${q.args?.data?.functionName ? ' ' + q.args.data.functionName : ''} ${ms(q.dur)}`; console.log(`    ${String(ms(e.dur)).padStart(5)} ms @ ${String(ms(e.ts - T0)).padStart(5)} · ${texto(e)}${dentro.length ? ' > ' + [...new Set(dentro.map(texto))].slice(0, 9).join(' > ') : ''}`); }
  }
  await b.close();
}
srv.close(); process.exit(0);

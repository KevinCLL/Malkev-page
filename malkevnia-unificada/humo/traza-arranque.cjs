// Lo que hace el hilo principal (y el proceso gráfico) durante el arranque que no es JavaScript: maquetar, decodificar, subir, pintar
// lienzos…   node humo/traza-arranque.cjs <url> [--nivel medio] [--tarjeta]   (--tarjeta: con el Chrome y la gráfica del ordenador)
let pw; try { pw = require('playwright'); } catch { pw = require('@playwright/test'); } const { chromium } = pw;
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; }, real = a.includes('--tarjeta');
(async () => {
  const b = await chromium.launch(real ? { channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] } : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' }), page = await ctx.newPage(), cdp = await b.newBrowserCDPSession(), ev = [];
  await page.addInitScript(n => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch {} }, op('nivel', 'medio'));
  cdp.on('Tracing.dataCollected', d => { for (const e of d.value) if (e.ph === 'X' && e.dur > 300 || e.ph === 'M') ev.push(e); });
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'blink', 'v8', 'cc', 'gpu', 'viz', 'toplevel', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.compile'] } });
  const u = new URL(a.find(x => /^https?:/.test(x)) || 'http://127.0.0.1:8810/index.html'); u.searchParams.set('intro', '0');
  await page.goto(u.href, { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 120000 }); await page.evaluate(() => window.Malkevnia.preparada);
  const fin = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await fin; await b.close();
  const hilos = {}, procs = {}; for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') hilos[e.pid + '/' + e.tid] = e.args.name; if (e.name === 'process_name') procs[e.pid] = e.args.name; }
  const por = {}; for (const e of ev) if (e.ph === 'X') (por[e.pid + '/' + e.tid] ||= []).push(e);
  for (const [k, l] of Object.entries(por)) {
    const nombre = `${procs[k.split('/')[0]] || '?'} · ${hilos[k] || k}`; if (!/CrRendererMain|CrGpuMain|VizCompositor|Compositor$/.test(nombre)) continue;
    // tiempo propio de cada suceso: el suyo menos el de los que lleva dentro
    l.sort((x, y) => x.ts - y.ts || y.dur - x.dur); const pila = [], propio = {}, n = {}; let total = 0;
    const cierra = hasta => { while (pila.length && pila.at(-1).fin <= hasta) { const p = pila.pop(); propio[p.e.name] = (propio[p.e.name] || 0) + p.libre; n[p.e.name] = (n[p.e.name] || 0) + 1; } };
    for (const e of l) { cierra(e.ts); if (pila.length) pila.at(-1).libre -= e.dur; else total += e.dur; pila.push({ e, fin: e.ts + e.dur, libre: e.dur }); } cierra(Infinity);
    if (total < 3e5) continue; console.log(`\n${nombre}: ${(total / 1000).toFixed(0)} ms`);
    for (const [q, v] of Object.entries(propio).sort((x, y) => y[1] - x[1]).slice(0, 18)) console.log(`  ${(v / 1000).toFixed(0).padStart(6)} ms  ×${n[q]}  ${q}`);
  }
})().catch(e => { console.error(e); process.exit(1); });

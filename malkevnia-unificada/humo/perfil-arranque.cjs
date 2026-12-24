// En qué se va el procesador desde que se abre la página hasta que se puede embarcar (perfil de la CPU, sin contar la espera a la
// tarjeta gráfica).   node humo/perfil-arranque.cjs <url> [--nivel medio] [--top 40] [--desde nombre-de-función]
const { chromium } = require('playwright'); const fs = require('fs');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' }), page = await ctx.newPage();
  await page.addInitScript(n => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch {} }, op('nivel', 'medio'));
  const cdp = await ctx.newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start'); const u = new URL(a.find(x => /^https?:/.test(x)) || 'http://127.0.0.1:8810/index.html'); u.searchParams.set('intro', '0');
  await page.goto(u.href, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 120000 }); await page.evaluate(() => window.Malkevnia.preparada);
  const { profile } = await cdp.send('Profiler.stop'); console.log(await page.evaluate(() => window.Malkevnia.diagnostico?.resumen() || ''));
  await b.close(); fs.writeFileSync(__dirname + '/arranque.cpuprofile', JSON.stringify(profile));
  const nodos = new Map(profile.nodes.map(n => [n.id, n])), propio = new Map(), dt = profile.timeDeltas; profile.samples.forEach((s, i) => propio.set(s, (propio.get(s) || 0) + dt[i] / 1000));
  for (const n of profile.nodes) for (const h of n.children || []) nodos.get(h).padre = n;
  const corto = u => (u || '').replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, '') || '(motor)';
  const porFn = new Map(), porMod = new Map(), dentro = new Map(); let total = 0;
  for (const [id, ms] of propio) {
    const n = nodos.get(id), f = n.callFrame; if (/^\((idle|program|root)\)$/.test(f.functionName)) continue; total += ms;
    const k = `${f.functionName || '(anónima)'}  ${corto(f.url)}:${f.lineNumber + 1}`; porFn.set(k, (porFn.get(k) || 0) + ms);
    // lo nativo y Three se cargan a quien los llamó
    let p = n; while (p && (!p.callFrame.url || /three|jsdelivr|unpkg|esm\.sh/.test(p.callFrame.url))) p = p.padre; const m = corto(p?.callFrame.url); porMod.set(m, (porMod.get(m) || 0) + ms);
    const vistos = new Set(); for (let q = n; q; q = q.padre) { const g = q.callFrame, kk = `${g.functionName || '(anónima)'}  ${corto(g.url)}:${g.lineNumber + 1}`; if (g.url && !vistos.has(kk)) { vistos.add(kk); dentro.set(kk, (dentro.get(kk) || 0) + ms); } }
  }
  const T = +op('top', 32), lista = (m, t) => { console.log(`\n${t}`); for (const [k, v] of [...m].sort((x, y) => y[1] - x[1]).slice(0, T)) console.log(`  ${v.toFixed(0).padStart(6)} ms  ${k}`); };
  console.log(`\nprocesador ocupado ${total.toFixed(0)} ms`); lista(porMod, 'POR FICHERO (con lo que pide a Three y al navegador)'); lista(porFn, 'POR FUNCIÓN (solo ella)'); lista(dentro, 'POR FUNCIÓN (con lo que llama)');
})().catch(e => { console.error(e); process.exit(1); });

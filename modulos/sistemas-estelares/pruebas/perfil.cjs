// node perfil.cjs <carga|vista> <semilla> …: en qué se va el JS. «carga»: dentro de cargar(); «vista»: en 300 fotogramas ya asentados (MOD, C, EXO)
const { chromium } = require('playwright');
(async () => {
  const [que, ...sem] = process.argv.slice(2);
  const browser = await chromium.launch(require('./navegador.cjs')); const page = await browser.newPage({ viewport: { width: 220, height: 140 } }); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${process.env.MOD || 'sistemas-estelares'}&c=${process.env.C || 'alta'}${process.env.EXO ? '&exo=1' : ''}#malkevnia`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
  await page.waitForFunction(() => !visor.root.classList.contains('saltando'), null, { timeout: 60000, polling: 100 }); await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  for (const s of sem) {
    if (que === 'vista') { await page.evaluate((s) => visor.cargar(s), s); await page.waitForFunction(() => !visor.root.classList.contains('saltando'), null, { timeout: 60000, polling: 100 }); await page.waitForFunction(() => !visor.sistema.bodies.some((b) => b.asa && b.asa.listo === false), null, { timeout: 60000, polling: 100 }).catch(() => {}); }
    await cdp.send('Profiler.start'); const ms = await page.evaluate(async ([que, s]) => { const t = performance.now(); if (que === 'carga') visor.cargar(s); else for (let i = 0; i < 300; i++) await new Promise((r) => requestAnimationFrame(r)); return performance.now() - t; }, [que, s]); const { profile: p } = await cdp.send('Profiler.stop');
    const N = new Map(p.nodes.map((n) => [n.id, n])), dt = p.timeDeltas, self = new Map(), tot = new Map(), padre = new Map(); for (const n of p.nodes) for (const h of n.children || []) padre.set(h, n.id);
    const nom = (n) => `${n.callFrame.functionName || '(anónima)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`; const inc = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    p.samples.forEach((id, i) => { const d = dt[i] / 1000; inc(self, nom(N.get(id)), d); const vis = new Set(); for (let q = id; q; q = padre.get(q)) { const k = nom(N.get(q)); if (!vis.has(k)) { vis.add(k); inc(tot, k, d); } } });
    const tabla = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `   ${v.toFixed(1).padStart(7)} ms  ${k}`).join('\n'); const div = que === 'vista' ? ' (de 300 fotogramas)' : '';
    console.log(`== ${s}: ${ms.toFixed(0)} ms${div}\n propio\n${tabla(self, 16)}\n con lo que llama\n${tabla(tot, 26)}`);
    if (que === 'carga') await page.waitForFunction(() => !visor.root.classList.contains('saltando'), null, { timeout: 60000, polling: 100 });
  }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

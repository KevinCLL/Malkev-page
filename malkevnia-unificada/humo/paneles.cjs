// Qué cuesta abrir cada panel (tablero de logros, lector de la bitácora…): JavaScript, estilos, maquetar y pintar, en ms del hilo de la página.
//   node humo/paneles.cjs <url> [--nivel bajo] [--ancho 1720 --alto 900] [--veces 2] [--fotos carpeta]
// La primera vez es la que nota el jugador: letras sin medir y nada en caché. Los tiempos son de esta máquina, solo valen para comparar.
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const USAR = r => `window.__nave.interact.find(i => ${r}.test(typeof i.label === 'function' ? i.label() : i.label)).run()`, ESC = `dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))`;
const PANELES = {
  logros: ['M.extensiones.logros.tablero.open("logros")', 'M.extensiones.logros.tablero.close()'],
  misiones: ['M.extensiones.logros.tablero.open("misiones")', 'M.extensiones.logros.tablero.close()'],
  bitacora: [USAR('/holopanel/i'), ESC],
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +op('ancho', 1720), height: +op('alto', 900) }, locale: 'es-ES' }), page = await ctx.newPage();
  page.on('pageerror', e => console.log('ERROR', String(e).slice(0, 300)));
  await page.addInitScript(n => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch { /* da igual */ } }, op('nivel', 'bajo'));
  const u = new URL(a.find(x => /^https?:/.test(x))); u.searchParams.set('intro', '0');
  await page.goto(u.href, { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await page.evaluate(() => window.Malkevnia.preparada);
  await page.evaluate(() => { document.querySelector('#start .btn')?.click(); }); await page.waitForTimeout(2500);
  // la nave no se dibuja: aquí solo interesa la página
  await page.evaluate(() => { const r = window.Malkevnia.renderer; r.render = () => {}; const c = window.Malkevnia.composer; if (c) c.render = () => {}; });
  for (let v = 0; v < +op('veces', 2); v++) for (const [n, [abre, cierra]] of Object.entries(PANELES)) {
    await page.waitForTimeout(600); await b.startTracing(page, { screenshots: false, categories: ['devtools.timeline', 'blink.user_timing', 'toplevel'] });
    const js = await page.evaluate(`(async () => { const M = window.Malkevnia; await new Promise(r => requestAnimationFrame(r)); const t0 = performance.now(); ${abre}; const t1 = performance.now(); document.body.offsetHeight; const t2 = performance.now(); return [t1 - t0, t2 - t1]; })()`).catch(e => { console.log(n, 'no se abre:', String(e).slice(0, 200)); return null; });
    await page.waitForTimeout(900); const traza = JSON.parse((await b.stopTracing()).toString()); if (!js) continue;
    const suma = {}, peor = {}; for (const e of traza.traceEvents) if (e.ph === 'X' && e.dur) { suma[e.name] = (suma[e.name] || 0) + e.dur / 1000; peor[e.name] = Math.max(peor[e.name] || 0, e.dur / 1000); }
    const q = k => (suma[k] || 0).toFixed(1) + (peor[k] > 1 ? ` (${peor[k].toFixed(0)})` : '');
    const nodos = await page.evaluate(() => document.querySelectorAll('.lg-holo *, .bx-reader:not([hidden]) *').length);
    console.log(`${v + 1}ª ${n.padEnd(15)} js ${js[0].toFixed(1)} · estilo+maqueta ${js[1].toFixed(1)} · estilos ${q('UpdateLayoutTree')} · maquetar ${q('Layout')} · prepintar ${q('PrePaint')} · pintar ${q('Paint')} · capas ${q('Layerize')} · entregar ${q('Commit')} · trama ${q('RasterTask')} · descodificar ${q('ImageDecodeTask')} · tarea mayor ${(peor['RunTask'] || peor['ThreadControllerImpl::RunTask'] || 0).toFixed(0)} · ${nodos} nodos`);
    if (op('guardar')) fs.writeFileSync(path.join(op('guardar'), `${n.replace(/\W/g, '-')}-${v + 1}.json`), JSON.stringify(traza));
    if (op('fotos')) for (const y of [0, 900]) {
      await page.evaluate(y => { const c = document.querySelector('.lg-tablero:not([hidden]) .lg-cuerpo') || document.querySelector('.bx-reader:not([hidden]) .bx-body'); if (c) c.scrollTop = y; }, y); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(op('fotos'), `${n}-${y}.png`) });
    }
    await page.evaluate(`(() => { const M = window.Malkevnia; ${cierra}; })()`);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

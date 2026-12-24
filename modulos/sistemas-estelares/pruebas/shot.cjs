// node shot.cjs "<semilla>|<id a enfocar>|<nombre fichero>|<ms>|<js extra>" ...
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const W = +(process.env.W || 1280), H = +(process.env.H || 760), c = process.env.C || 'media';
  for (const arg of process.argv.slice(2)) {
    const [seed, foco, name, ms, js] = arg.split('|');
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: !!process.env.MOB, hasTouch: !!process.env.MOB });
    const logs = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text().slice(0, 300)); });
    page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
    const t0 = Date.now();
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=${c}${process.env.EXO ? "&exo=1" : ""}#${encodeURIComponent(seed)}`);
    await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
    if (foco) await page.evaluate((id) => visor.enfocar(id), foco);
    if (js) await page.evaluate(js);
    await page.waitForTimeout(+(ms || 4000));
    await page.screenshot({ path: name, timeout: 90000 });
    const info = await page.evaluate(() => ({ frames: visor.renderer.info.render.frame, calls: visor.renderer.info.render.calls, tris: visor.renderer.info.render.triangles, nombre: visor.sistema.spec.nombre, arq: visor.sistema.spec.arquitectura }));
    console.log(name, JSON.stringify(info), ((Date.now() - t0) / 1000).toFixed(1) + 's', logs.filter((l) => !/GPU stall|KHR_parallel|swiftshader|GL_CLOSE_PATH|Automatic fallback|GroupMarkerNotSet/i.test(l)).slice(0, 5));
    await page.close();
  }
  await browser.close();
})();

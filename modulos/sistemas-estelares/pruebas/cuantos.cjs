// node cuantos.cjs <semilla> <carpeta>… : programas enlazados hasta que se levanta la cortina, y cuántos de más con la misma fuente
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  for (const mod of process.argv.slice(3)) {
    const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); const logs = []; page.on('pageerror', (e) => logs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || /WebGL|THREE/.test(m.text())) logs.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype, l = G.linkProgram; window.__n = 0; G.linkProgram = function (p) { __n++; return l.call(this, p); }; });
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=alta${process.env.EXO ? '&exo=1' : ''}#${process.argv[2]}`); await page.waitForFunction(() => window.listo && visor.sistema.time > 0 && !visor.root.classList.contains('saltando'), null, { timeout: 90000, polling: 50 });
    console.log(mod, await page.evaluate(() => { const r = visor.renderer, k = r.info.programs.map((p) => p.cacheKey); return { enlazados: __n, vivos: r.info.programs.length, repetidos: k.length - new Set(k).size, geometrias: r.info.memory.geometries, texturas: r.info.memory.textures }; }), logs.filter((x) => !/KHR_parallel|swiftshader|ReadPixels/i.test(x)).slice(0, 4)); await page.close();
  }
  await browser.close();
})();

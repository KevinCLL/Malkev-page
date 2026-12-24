// Saltos seguidos entre los mismos sistemas: cuánto tarda cada uno, si se sueltan geometrías y texturas, y si la imagen vuelve
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 220, height: 140 } }); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto('http://localhost:' + (process.env.PUERTO || 8931) + '/test.html?c=media#goliat'); await page.waitForFunction(() => window.listo);
  const lista = (process.argv[2] || 'goliat,ambar,winter,goliat,ambar,winter,goliat').split(',');
  for (const s of lista) {
    const r = await page.evaluate(async (s) => {
      const t0 = performance.now(); if (visor.sistema.spec.seed !== s) visor.cargar(s); const t1 = performance.now(); let peor = 0, ult = t1;
      await new Promise((ok) => { const g = () => { const t = performance.now(); peor = Math.max(peor, t - ult); ult = t; (!visor.root.classList.contains('saltando') || t - t0 > 14000) ? ok() : requestAnimationFrame(g); }; requestAnimationFrame(g); });
      const i = visor.renderer.info; return { seed: s, cargar: +(t1 - t0).toFixed(0), total: +(performance.now() - t0).toFixed(0), peorFotograma: +peor.toFixed(0), prog: i.programs.length, geo: i.memory.geometries, tex: i.memory.textures };
    }, s); console.log(JSON.stringify(r));
  }
  // dos saltos pisándose y cierre en plena carga: no debe fallar nada
  await page.evaluate(async () => { visor.cargar('olimpo'); visor.cargar('marea'); await new Promise((r) => setTimeout(r, 1500)); }); console.log('pisados ->', await page.evaluate(() => visor.sistema.spec.seed));
  await page.evaluate(async () => { visor.cargar('perihelio'); visor.dispose(); await new Promise((r) => setTimeout(r, 800)); }); console.log('cierre en plena carga', logs); await browser.close();
})();

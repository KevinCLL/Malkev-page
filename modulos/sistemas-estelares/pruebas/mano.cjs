const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }); const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GroupMarker|fallback|parallel_shader/i.test(m.text())) logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/mano.html#sistema-Crisol`); await page.waitForFunction(() => window.listo);
  // la capa emite `destino` con la semilla en minúsculas: tiene que abrir una sola vez y con la semilla tal y como se escribió
  await page.evaluate(() => { M.bus.emit('start'); setTimeout(() => M.bus.emit('destino', { modo: 'sistema', id: 'crisol' }), 250); });
  await page.waitForSelector('.mkv-carto canvas'); await page.waitForTimeout(3500);
  console.log('abierto', await page.evaluate(() => JSON.stringify({ seed: M.sistemasEstelares.visor.sistema.spec.seed, capas: document.querySelectorAll('.mkv-carto').length, ev, pasos, pr: M.sistemasEstelares.visor.renderer.getPixelRatio() })));
  await page.screenshot({ path: 'mano.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(600);
  console.log('cerrado', await page.evaluate(() => JSON.stringify({ abierto: M.sistemasEstelares.abierto, capas: document.querySelectorAll('.mkv-carto, .mkv-capa-sistema').length, ev: ev.slice(-1), pasos })));
  await page.evaluate(() => ext.dispose()); console.log('desmontado', await page.evaluate(() => !M.sistemasEstelares), logs); await browser.close();
})();

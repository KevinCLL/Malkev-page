const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 900, height: 560 } }); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto('http://localhost:' + (process.env.PUERTO || 8931) + '/test.html?c=media#itaca'); await page.waitForFunction(() => window.listo);
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const b = visor.sistema.bodies.find((x) => x.destino); visor.enfocar(b.id, { dur: 0.3 }); }); await page.waitForTimeout(2500);
  await page.screenshot({ path: 'cr0.png' });
  const antes = await page.evaluate(() => visor.sistema.spec.seed); const dest = await page.evaluate(() => visor.sistema.bodies.find((x) => x.destino).destino.nombre);
  await page.click('[data-cruzar]'); await page.waitForTimeout(1500); await page.screenshot({ path: 'cr1.png' });
  await page.waitForFunction((a) => visor.sistema.spec.seed !== a, antes, { timeout: 25000 }); await page.waitForTimeout(4500);
  console.log('cruza:', antes, '->', await page.evaluate(() => visor.sistema.spec.nombre), '(esperado', dest + ')', await page.evaluate(() => location.hash), logs);
  await page.screenshot({ path: 'cr2.png' }); await page.goBack(); await page.waitForTimeout(1500); console.log('atrás ->', await page.evaluate(() => visor.sistema.spec.seed));
  await page.click('[data-act="destinos"]'); await page.waitForTimeout(1200); await page.screenshot({ path: 'cr3.png' });
  await page.click('.dest[data-i="2"]'); await page.waitForTimeout(3500); console.log('destino 3 ->', await page.evaluate(() => visor.sistema.spec.seed), logs); await browser.close();
})();

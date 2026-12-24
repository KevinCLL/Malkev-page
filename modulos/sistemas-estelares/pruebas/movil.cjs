const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const [w, h, pre, seed] = [+process.argv[2], +process.argv[3], process.argv[4], process.argv[5]];
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja#` + seed); await page.waitForFunction(() => window.listo); await page.waitForTimeout(2500);
  await page.screenshot({ path: pre + '1.png' });
  await page.tap('.toggleSys').catch(() => {}); await page.waitForTimeout(500); await page.screenshot({ path: pre + '2.png' });
  await page.evaluate(() => document.querySelector('.sys').classList.remove('open')); await page.evaluate(() => visor.enfocar(visor.sistema.spec.planetas[1].id, { dur: 0.3 })); await page.waitForTimeout(1600); await page.screenshot({ path: pre + '3.png' });
  await page.tap('[data-act="capas"]'); await page.waitForTimeout(400); await page.screenshot({ path: pre + '4.png' }); await page.tap('[data-act="capas"]');
  await page.tap('[data-act="destinos"]'); await page.waitForTimeout(900); await page.screenshot({ path: pre + '5.png' });
  const desb = await page.evaluate(() => { const W = innerWidth; return [...document.querySelectorAll('.mkv-carto button, .mkv-carto .panel')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > W + 1 && !e.closest('.time')).map((e) => e.className + '|' + e.textContent.slice(0, 20)); });
  console.log(pre, 'fuera de pantalla:', desb, 'errores:', logs); await browser.close();
})();

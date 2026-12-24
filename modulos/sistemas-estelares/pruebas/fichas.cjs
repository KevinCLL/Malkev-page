// node fichas.cjs <semilla> …: el texto de todas las fichas, para leerlo de corrido
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } }); const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  for (const seed of process.argv.slice(2)) {
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja#${encodeURIComponent(seed)}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
    const t = await page.evaluate(() => { const out = [document.querySelector('.sys').innerText.replace(/\n+/g, ' | ')]; for (const b of [...document.querySelectorAll('.sys [data-focus]')]) { b.click(); out.push(document.querySelector('.info').innerText.replace(/\n+/g, ' | ')); } return out; });
    console.log('\n■', seed); for (const x of t) console.log(' ·', x.slice(0, 900)); await page.goto('about:blank');
  }
  console.log(logs); await browser.close();
})();

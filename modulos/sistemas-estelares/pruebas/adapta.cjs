// La página suelta tal cual la abrirá Malkev: portada, resolución adaptativa y «Al azar»
const { chromium } = require('playwright'); const path = require('path'); const T3 = path.join(__dirname, 'node_modules/three');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const logs = [];
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/modulos/sistemas-estelares/index.html`); await page.waitForSelector('.loading.hide', { state: 'attached', timeout: 40000 });
  const est = () => page.evaluate(() => { const c = document.querySelector('canvas.mkv-c'); return { ancho: c.width, css: c.clientWidth, titulo: document.querySelector('.sys h1')?.textContent, hash: location.hash }; });
  console.log('al llegar', JSON.stringify(await est())); await page.waitForTimeout(8000); console.log('a los 8 s', JSON.stringify(await est()));
  await page.screenshot({ path: 'ada1.png' });
  await page.click('[data-act="next"]'); await page.waitForTimeout(3000); console.log('al azar', JSON.stringify(await est())); await page.screenshot({ path: 'ada2.png' });
  console.log(logs.filter((l) => !/ERR_FAILED/.test(l))); await browser.close();
})();

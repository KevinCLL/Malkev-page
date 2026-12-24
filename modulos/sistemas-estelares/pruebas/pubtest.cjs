const { chromium } = require('playwright'); const path = require('path'); const T3 = path.join(__dirname, 'node_modules/three');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 1000, height: 620 } }); const logs = [];
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  page.on('console', (m) => { if (['error'].includes(m.type())) logs.push(m.text().slice(0, 240)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  await page.goto('http://localhost:8934/marco'); const f = page.frames().find((x) => x.url().includes('index.html')) || (await page.waitForEvent('frameattached'), page.frames()[1]);
  await f.waitForSelector('.loading.hide', { state: 'attached', timeout: 40000 }); console.log(T(), 'abierta', await f.evaluate(() => [document.querySelector('.sys h1').textContent, document.title, !document.getElementById('espera'), document.querySelector('[data-act=copy]').title]));
  await page.waitForTimeout(1500); await page.screenshot({ path: 'pub1.png' });
  await f.click('[data-act="destinos"]'); await f.waitForSelector('.dest img'); await page.waitForTimeout(500); await page.screenshot({ path: 'pub2.png' });
  await f.locator('.dest', { hasText: 'El faro de' }).click(); await f.waitForFunction(() => location.hash === '#faro' && !document.querySelector('.mkv-carto').classList.contains('saltando'), null, { timeout: 30000 });
  console.log(T(), 'destino', await f.evaluate(() => [location.hash, document.querySelector('.sys h1').textContent, document.title]));
  await page.waitForTimeout(3500); await page.screenshot({ path: 'pub3.png' });
  console.log(logs.filter((l) => !/ERR_FAILED/.test(l))); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

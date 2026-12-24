// node avisos.cjs <ancho> <alto> <prefijo>: en la nave, ¿los avisos (diario, logros) tapan algo de la cartografía recién abierta?
const { chromium } = require('playwright'); const path = require('path'); const T3 = path.join(__dirname, 'node_modules/three');
(async () => {
  const [w, h, pre] = [+process.argv[2] || 390, +process.argv[3] || 780, process.argv[4] || 'aviso-'];
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 900 });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const logs = []; page.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { window.__ev = []; for (const n of ['modeready', 'loaded', 'start']) addEventListener('malkevnia:' + n, (e) => __ev.push([n, e.detail?.mode ?? null])); });
  const t0 = Date.now(), T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  await page.goto('http://localhost:' + (process.env.PUERTO || 8935) + '/index.html?intro=0#sistema-crisol');
  await page.waitForFunction(() => __ev.some((e) => e[0] === 'loaded'), null, { timeout: 90000 }); await page.evaluate(() => document.getElementById('go').click());
  await page.waitForSelector('.mkv-carto canvas', { timeout: 90000 }); console.log(T(), 'abierta');
  const vistos = new Map();
  for (let i = 0; i < 26; i++) {
    const r = await page.evaluate(() => {
      const caja = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, choca = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 2;
      const avisos = [...document.querySelectorAll('#mk-toasts > *, .lg-avisos > *, #mk-pildoras > *')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').filter((e) => +getComputedStyle(e).opacity > 0.1 && e.getBoundingClientRect().height > 4);
      const mios = ['.top .sys', '.top .title', '.top button', '.card.open', '.panel', '.bottom button', '.help', '.toast.on'].flatMap((s) => [...document.querySelectorAll('.mkv-carto ' + s)].map((e) => [s, e])).filter(([, e]) => e.getClientRects().length && +getComputedStyle(e).opacity > 0.1);
      return avisos.map((a) => ({ aviso: (a.closest('[id],[class]')?.parentElement?.id || a.parentElement.className) + ' «' + a.textContent.trim().slice(0, 70) + '»', caja: caja(a), tapa: mios.filter(([, e]) => choca(caja(a), caja(e))).map(([s, e]) => s + ' «' + e.textContent.trim().slice(0, 24) + '» ' + caja(e)) }));
    });
    for (const x of r) if (!vistos.has(x.aviso)) { vistos.set(x.aviso, 1); console.log(T(), JSON.stringify(x)); await page.screenshot({ path: `${pre}${vistos.size}.png`, timeout: 60000 }).catch(() => {}); }
    await page.waitForTimeout(400);
  }
  await page.screenshot({ path: `${pre}fin.png`, timeout: 60000 }).catch(() => {});
  console.log(T(), 'avisos vistos:', vistos.size, 'errores:', logs.filter((l) => !/ERR_FAILED|KHR_/.test(l)).slice(0, 5)); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

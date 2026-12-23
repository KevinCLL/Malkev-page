const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/javascript' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.route('https://fonts.googleapis.com/**', r => r.abort());
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${server.address().port}/dev/montaje-test.html`);
  await p.waitForFunction('window.__done', null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: process.argv[2] });
  const abierto = await p.evaluate(() => ({ abierto: window.__M.exoticos.abierto, n: document.querySelectorAll('.mx-visor').length, meta: window.__M.exoticos.planetSpec('k3x9q2').meta.tipo }));
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  const cerrado = await p.evaluate(() => ({ abierto: window.__M.exoticos.abierto, n: document.querySelectorAll('.mx-visor').length, log: window.__log }));
  await p.evaluate(() => window.__ext.dispose());
  const tras = await p.evaluate(() => ({ M: !!window.__M.exoticos }));
  console.log(JSON.stringify({ abierto, cerrado, tras, errs }, null, 1));
  await b.close(); server.close();
})();

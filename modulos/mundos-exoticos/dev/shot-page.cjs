#!/usr/bin/env node
// Captura una página del directorio ME (o un HTML suelto) con Chromium headless.
// Uso: node dev/shot-page.cjs <ruta relativa a ME> <salida.png> [ancho alto] [#hash] [--wait ms] [--click selector] [--mobile]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const a = process.argv.slice(2);
const flag = (k) => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };
const wait = +(flag('--wait') || 2500);
const click = flag('--click');
const mob = a.includes('--mobile'); if (mob) a.splice(a.indexOf('--mobile'), 1);
const [rel, out, W = '1440', H = '900', hash = ''] = a;
const ROOT = path.resolve(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctxOpts = mob ? { ...devices['iPhone 13'], deviceScaleFactor: 1 } : { viewport: { width: +W, height: +H } };
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  // CDN de three -> copia local; fuentes de Google -> abortar (no hay red en el navegador)
  const LIB = path.join(ROOT, 'lib');
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
    const u = new URL(route.request().url());
    const p = u.pathname.replace('/npm/three@0.160.0/build/', '/').replace('/npm/three@0.160.0/examples/jsm/', '/addons/');
    const f = path.join(LIB, p);
    if (fs.existsSync(f)) route.fulfill({ path: f, contentType: 'text/javascript' }); else route.abort();
  });
  await page.route('https://fonts.googleapis.com/**', r => r.abort());
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  const logs = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().slice(0, 3000)}`); });
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
  const port = server.address().port;
  await page.goto(`http://127.0.0.1:${port}/${rel}${hash}`);
  await page.waitForTimeout(wait);
  if (click) { for (const sel of click.split('|')) { await page.click(sel); await page.waitForTimeout(1200); } }
  await page.screenshot({ path: out });
  const info = await page.evaluate(() => ({ title: document.title, hash: location.hash, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  console.log(JSON.stringify(info));
  for (const l of logs) console.log(l);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(2); });

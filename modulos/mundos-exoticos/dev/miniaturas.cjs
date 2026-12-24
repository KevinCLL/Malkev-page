#!/usr/bin/env node
// Hoja de miniaturas del catálogo: miniaturas.webp (320×240 cada una) y dev/miniaturas.json (qué hay en cada casilla).
//   node dev/miniaturas.cjs [--solo tipo1,tipo2]   (con --solo se rehacen esas y se conservan las demás)
const http = require('http'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), TMP = path.join(ROOT, 'dev/shots/minis'), N = 3, COLS = 7;
const solo = process.argv.includes('--solo') ? process.argv[process.argv.indexOf('--solo') + 1].split(',') : null;
const esc = JSON.parse(fs.readFileSync(path.join(__dirname, 'escaparate.json'), 'utf8'));
const ajustes = JSON.parse(fs.readFileSync(path.join(__dirname, 'miniaturas-ajustes.json'), 'utf8')); // { tipo: { cam, light, zoom, q } }
const ids = [...fs.readFileSync(path.join(ROOT, 'tipos/index.js'), 'utf8').matchAll(/from '\.\/([a-z-]+)\.js'/g)].map(m => m[1]);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  const cola = ids.filter(t => !(solo ? !solo.includes(t) && fs.existsSync(path.join(TMP, t + '.png')) : false));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(Array.from({ length: N }, async () => {
    while (cola.length) {
      const t = cola.shift(), a = ajustes[t] || {}, page = await browser.newPage({ viewport: { width: 640, height: 480 } });
      const q = new URLSearchParams({ tipo: t, seed: (esc[t] || ['a1'])[0], w: 640, h: 480, ...(a.cam ? { cam: a.cam } : {}), ...(a.light ? { light: a.light } : {}), ...(a.dist ? { dist: a.dist } : {}), ...(a.q || {}) });
      await page.goto(`http://127.0.0.1:${server.address().port}/dev/test.html?${q}`);
      await page.waitForFunction('window.__done || window.__error', null, { timeout: 90000 });
      const e = await page.evaluate(() => window.__errors); if (e.length) console.log('✗', t, e[0]);
      await page.screenshot({ path: path.join(TMP, t + '.png') }); await page.close();
    }
  }));
  await browser.close(); server.close();
  const filas = Math.ceil(ids.length / COLS);
  execFileSync('montage', [...ids.map(t => path.join(TMP, t + '.png')), '-resize', '320x240', '-background', '#05040b', '-geometry', '320x240+0+0', '-tile', `${COLS}x${filas}`, '-quality', '80', path.join(ROOT, 'miniaturas.webp')]);
  fs.writeFileSync(path.join(__dirname, 'miniaturas.json'), JSON.stringify({ archivo: 'miniaturas.webp', columnas: COLS, filas, orden: ids }));
  console.log(`${ids.length} miniaturas · ${(fs.statSync(path.join(ROOT, 'miniaturas.webp')).size / 1024).toFixed(0)} KB`);
})().catch(e => { console.error(e); process.exit(1); });

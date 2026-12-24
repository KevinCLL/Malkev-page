#!/usr/bin/env node
// Prueba la galería entera en Chromium sin pantalla: ejecuta pasos y hace capturas.
//   node dev/visor-test.cjs --out dir [--w 1440 --h 900] [--dpr 1] [--tactil] [--reducido] [--hash '#coralino--a1'] [--q 'calidad=media']
//        [--pagina dev/galeria-dev.html] --pasos "listo; foto a; js visor.enfocarLuna(0); quieto; espera 1500; foto b; clic .mx-cat-abrir; tecla g; escribe #mx-buscar=malkev"
// Cada paso va separado por «;». «quieto» espera a que acabe el viaje. Al final avisa de errores de consola y de desbordes.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const A = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); A[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; } }
const ROOT = path.resolve(__dirname, '..'), OUT = path.resolve(A.out || path.join(ROOT, 'dev/shots/visor'));
const W = +(A.w || 1440), H = +(A.h || 900), PAG = A.pagina || 'dev/galeria-dev.html';
const FUENTES = process.env.FUENTES || path.join(ROOT, 'lib/fuentes');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: +(A.dpr || 1), hasTouch: !!A.tactil, isMobile: !!A.tactil, reducedMotion: A.reducido ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
    const f = path.join(ROOT, 'lib', new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/build/', '/').replace('/npm/three@0.160.0/examples/jsm/', '/addons/'));
    if (fs.existsSync(f)) route.fulfill({ path: f, contentType: 'text/javascript' }); else route.abort();
  });
  const mapa = fs.existsSync(path.join(FUENTES, 'mapa.txt')) ? Object.fromEntries(fs.readFileSync(path.join(FUENTES, 'mapa.txt'), 'utf8').trim().split('\n').map(l => l.split(' '))) : {};
  await page.route('https://fonts.googleapis.com/**', r => fs.existsSync(path.join(FUENTES, 'f.css')) ? r.fulfill({ path: path.join(FUENTES, 'f.css'), contentType: 'text/css' }) : r.abort());
  await page.route('https://fonts.gstatic.com/**', r => { const n = mapa[r.request().url()]; return n ? r.fulfill({ path: path.join(FUENTES, n), contentType: 'font/woff2', headers: { 'Access-Control-Allow-Origin': '*' } }) : r.abort(); });
  const logs = [];
  page.on('console', m => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/GPU stall due to ReadPixels|Automatic fallback to software/.test(t)) logs.push(`[${m.type()}] ${t.slice(0, 1500)}`); });
  page.on('pageerror', e => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
  const t0 = Date.now(), seg = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  await page.goto(`http://127.0.0.1:${server.address().port}/${PAG}${A.q ? '?' + A.q : ''}${A.hash || ''}`);
  const quieto = () => page.waitForFunction(() => window.visor?.fase === 'quieto', null, { timeout: 60000, polling: 100 });
  for (const paso of String(A.pasos || 'quieto; foto inicio').split(';').map(s => s.trim()).filter(Boolean)) {
    const [orden] = paso.split(' '), resto = paso.slice(orden.length).trim();
    try {
      if (orden === 'listo') await page.waitForFunction(() => window.visor && window.visor.meta, null, { timeout: 60000, polling: 100 });
      else if (orden === 'quieto') await quieto();
      else if (orden === 'espera') await page.waitForTimeout(+resto);
      else if (orden === 'foto') { await page.screenshot({ path: path.join(OUT, resto + '.png'), timeout: 60000 }); const d = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, window.visor?.clave]); console.log(`  foto ${resto} (${seg()}) ${d[1]}${d[0] > 0 ? ` ⚠ desborda ${d[0]} px` : ''}`); }
      else if (orden === 'js') { const r = await page.evaluate((c) => { const v = eval(c); return v && typeof v === 'object' ? undefined : v; }, resto); if (r !== undefined) console.log(`  js ${resto.slice(0, 60)} → ${r}`); }
      else if (orden === 'clic') await page.click(resto, { timeout: 15000 });
      else if (orden === 'tecla') await page.keyboard.press(resto);
      else if (orden === 'escribe') { const i = resto.indexOf('='); await page.fill(resto.slice(0, i), resto.slice(i + 1)); }
      else console.log('  paso desconocido:', paso);
    } catch (e) { console.log(`  ❌ ${paso}: ${String(e.message).split('\n')[0]}`); }
  }
  console.log(`fin (${seg()}) · ${logs.length ? logs.length + ' avisos o errores' : 'consola limpia'}`);
  for (const l of [...new Set(logs)].slice(0, 12)) console.log(l);
  await browser.close(); server.close();
})().catch(e => { console.error(e); process.exit(2); });

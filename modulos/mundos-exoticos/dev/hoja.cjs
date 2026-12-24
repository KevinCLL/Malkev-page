#!/usr/bin/env node
// Hoja de contacto: muchos tipos/semillas/vistas en una sola imagen, con varias pestañas a la vez.
//   node dev/hoja.cjs --tipos cristalino,cometa --seeds a1,b2 --views front,night --out dev/shots/hoja.jpg [--cols 6] [--w 480 --h 360] [--q "civ=4"] [--n 3]
//   --tipos todos | fam:mineral   · imprime tiempos, triángulos y errores por captura
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(__dirname, '..');
const cat = JSON.parse(fs.readFileSync(path.join(__dirname, 'tipos.json'), 'utf8'));
const lista = Array.isArray(cat) ? cat : Object.values(cat).flat();
let tipos = opt('tipos', 'todos');
if (tipos === 'todos') tipos = lista.map(t => t.id);
else if (tipos.startsWith('fam:')) tipos = lista.filter(t => t.familia === tipos.slice(4)).map(t => t.id);
else tipos = tipos.split(',').filter(Boolean);
if (args.includes('--hechos')) tipos = tipos.filter(t => !fs.readFileSync(path.join(ROOT, 'tipos', t + '.js'), 'utf8').includes('PROVISIONAL'));
const seeds = opt('seeds', 'malkevnia').split(','), views = opt('views', 'front').split(',');
const W = +opt('w', 480), H = +opt('h', 360), N = +opt('n', 3), extra = opt('q', '');
const out = path.resolve(opt('out', path.join(ROOT, 'dev/shots/hoja.jpg')));
const cols = +opt('cols', Math.min(6, Math.max(2, seeds.length * views.length > 1 ? seeds.length * views.length : 6)));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hoja-'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = [];
  for (const t of tipos) for (const s of seeds) for (const v of views) jobs.push({ t, s, v, i: jobs.length });
  let malos = 0;
  const cola = jobs.slice();
  async function obrero() {
    while (cola.length) {
      const j = cola.shift(), page = await browser.newPage({ viewport: { width: W, height: H } }), logs = [];
      page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|GPU stall/.test(m.text())) logs.push(m.text().slice(0, 900)); });
      page.on('pageerror', e => logs.push('[pageerror] ' + e.message));
      const qs = new URLSearchParams({ seed: j.s, w: W, h: H, view: j.v, tipo: j.t });
      const t0 = Date.now();
      await page.goto(`http://127.0.0.1:${port}/dev/test.html?${qs}${extra ? '&' + extra : ''}`);
      try { await page.waitForFunction('window.__done || window.__error', null, { timeout: 150000 }); } catch { logs.push('[timeout]'); }
      const inf = await page.evaluate(() => ({ i: window.__info, e: window.__errors }));
      j.png = path.join(tmp, String(j.i).padStart(3, '0') + '.png');
      await page.screenshot({ path: j.png });
      await page.close();
      const m = inf.i?.meta, err = [...(inf.e || []), ...logs];
      if (err.length) malos++;
      j.lbl = `${j.t} · ${j.s} · ${j.v}${m?.extras?.Variante ? ' · ' + m.extras.Variante : ''} · civ${m?.civilizacion?.nivel ?? '?'}${err.length ? ' ✗' : ''}`;
      console.log(`${err.length ? '✗' : '✓'} ${j.lbl} · ${m?.nombre ?? ''} · draw ${inf.i?.drawCalls} · tris ${inf.i?.triangles} · ${inf.i?.renderMs} ms (${Date.now() - t0})`);
      if (inf.i?.coste) console.log(`    coste ${inf.i.coste}`);
      if (inf.i?.hdr) console.log('    hdr ' + JSON.stringify(inf.i.hdr.total) + inf.i.hdr.mallas.map(m => '\n      ' + JSON.stringify(m)).join(''));
      for (const e of err) console.log('    ' + e.replace(/\n/g, '\n    ').slice(0, 1200));
    }
  }
  await Promise.all(Array.from({ length: Math.min(N, jobs.length) }, obrero));
  await browser.close(); server.close();
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const a = [];
  for (const j of jobs) a.push('-label', j.lbl, j.png);
  execFileSync('montage', [...a, '-background', '#0c0a14', '-fill', '#cfc6f0', '-pointsize', '12', '-geometry', `${W}x${H}+3+3`, '-tile', `${cols}x`, '-quality', '88', out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`${jobs.length} capturas, ${malos} con avisos o errores → ${out}`);
  process.exit(malos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

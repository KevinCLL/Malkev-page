#!/usr/bin/env node
// Capturas del banco de pruebas en Chromium headless (WebGL por SwiftShader).
// Uso:
//   node dev/shot.cjs --tipo cristalino --seeds a,b,c --out /ruta/carpeta [--q "view=night&detail=media"] [--w 800 --h 600]
//   node dev/shot.cjs --tipo cristalino --seeds a --views front,night,top --out /ruta
// Sin --tipo, la semilla elige el tipo. Imprime errores de consola (incluidos errores de compilación GLSL),
// metadatos básicos y tiempos. Código de salida 1 si hubo errores.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(__dirname, '..');
const tipo = opt('tipo', '');
const seeds = opt('seeds', 'malkevnia').split(',').filter(Boolean);
const views = opt('views', '').split(',').filter(Boolean);
const out = path.resolve(opt('out', path.join(ROOT, 'dev', 'shots')));
const extra = opt('q', '');
const W = opt('w', '800'), H = opt('h', '600');
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let failed = false;
  const jobs = [];
  for (const s of seeds) for (const v of (views.length ? views : [''])) jobs.push({ s, v });
  for (const { s, v } of jobs) {
    const page = await browser.newPage({ viewport: { width: +W, height: +H } });
    const logs = [];
    page.on('console', m => { if (["error", "warning"].includes(m.type()) && !/ReadPixels|GPU stall/.test(m.text())) logs.push(`[${m.type()}] ${m.text().slice(0, 4000)}`); });
    page.on('pageerror', e => logs.push(`[pageerror] ${e.message}`));
    const qs = new URLSearchParams({ seed: s, w: W, h: H });
    if (tipo) qs.set('tipo', tipo);
    if (v) qs.set('view', v);
    const url = `http://127.0.0.1:${port}/dev/test.html?${qs}${extra ? '&' + extra : ''}`;
    const t0 = Date.now();
    await page.goto(url);
    try { await page.waitForFunction('window.__done || window.__error', null, { timeout: 120000 }); }
    catch { logs.push('[timeout] la página no terminó en 120 s'); }
    const info = await page.evaluate(() => ({ info: window.__info, errors: window.__errors }));
    const name = `${tipo || 'auto'}-${s}${v ? '-' + v : ''}.png`;
    await page.screenshot({ path: path.join(out, name) });
    const m = info.info?.meta;
    const glsl = logs.filter(l => /Shader Error|ERROR:|WebGLProgram|THREE\./.test(l));
    const bad = (info.errors && info.errors.length) || glsl.length || logs.some(l => l.startsWith('[pageerror]') || l.startsWith('[timeout]'));
    if (bad) failed = true;
    console.log(`\n== ${name}  (${Date.now() - t0} ms) ${bad ? '❌' : '✅'}`);
    if (m) console.log(`   ${m.nombre} · ${m.tipoNombre} · civ ${m.civilizacion?.nivel} · lunas ${m.lunas.length} · anillos ${m.anillos} · ${m.temperatura}°C · draw ${info.info.drawCalls} · tris ${info.info.triangles} · render ${info.info.renderMs} ms · glError ${info.info.glError}${info.info.disposed ? ` · tras dispose quedan ${info.info.geomsAfter} geometrías y ${info.info.texsAfter} texturas (lo normal: las del banco)` : ''}`);
    for (const e of info.errors || []) console.log('   ERROR ' + e);
    for (const l of logs) console.log('   ' + l);
    console.log('   -> ' + path.join(out, name));
    await page.close();
  }
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

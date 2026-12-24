// ¿Con qué letra se pinta el nombre del casco en la página suelta, según lo que tarden en llegar las letras de Google? node casco.cjs [carpeta de la página]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html', '.js': 'text/javascript' }, raiz = path.resolve(process.argv[2] || path.join(__dirname, '..'));
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(raiz, new URL(q.url, 'http://x').pathname === '/' ? 'index.html' : new URL(q.url, 'http://x').pathname); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(8771);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const tarda of [0, 250, 5000, -1]) {
    const cx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await cx.newPage(); let pedidas = 0;
    await cx.route(/fonts\.gstatic\.com/, async (r) => { pedidas++; if (tarda < 0) return r.abort(); if (tarda) await new Promise((k) => setTimeout(k, tarda)); r.continue().catch(() => {}); });
    await p.addInitScript(() => { window.__casco = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (/MALKEVNIA|MKV/.test(t)) __casco.push([t.slice(0, 14), this.font, document.fonts.check(this.font), [...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family + ' ' + x.weight).join(), Math.round(performance.now()), Math.round(this.measureText(t).width)]); return f.call(this, t, ...a); }; });
    p.on('pageerror', (e) => console.log('  excepción', e.message)); await p.goto('http://localhost:8771/', { waitUntil: 'load' }).catch((e) => console.log(e.message)); await p.waitForFunction(() => performance.getEntriesByName('universo:listo').length, null, { timeout: 120000 }).catch(() => console.log('  no llega'));
    console.log('letras a los', tarda, 'ms · ficheros', pedidas, JSON.stringify(await p.evaluate(() => ({ casco: __casco.slice(0, 2).concat(__casco.slice(2, 4).filter((x, i) => i > 1)), marcas: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('universo:')).map((m) => m.name.slice(9) + ' ' + Math.round(m.startTime)).join(' · ') }))));
    await cx.close();
  }
  await b.close(); srv.close();
})();

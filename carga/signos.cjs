// Qué signos que no están en las letras de la casa dibuja la nave en sus lienzos mientras carga, con qué letra y con qué grueso.
//   node carga/signos.cjs <carpeta de la nave construida>
// Una línea por letra y grueso: el momento de la primera vez, la letra que se pide, los signos y quién los dibuja. Lo que salga aquí tiene que estar en
// SIGNOS, en unificada/letras.js: si no, en un Windows recién encendido la página se queda parada hasta que se la traen.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const nave = path.resolve(process.argv[2]), tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(nave, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', tipos[path.extname(f)] || 'application/octet-stream'); r.end(b); }); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage();
  await p.addInitScript(() => { const t0 = performance.now();
    const G = window.__g = {}; for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) for (const k of ['fillText', 'strokeText', 'measureText']) { const o = C.prototype[k]; C.prototype[k] = function (s, ...a) { const x = String(s).match(/[^\u0000-\u024f\u2010-\u2026\u20ac]/gu); if (x) { const m = this.font.match(/^(.*?)(\d*\.?\d+)px(?:\/\S+)?\s+(.*)$/), q = G[(m[1].trim() || '400') + ' | ' + m[3]] ||= { t: Math.round(performance.now() - t0), c: {}, d: (new Error().stack || '').split('\n')[2].trim().slice(0, 140) }; for (const c of x) q.c[c] = (q.c[c] || 0) + 1; } return o.call(this, s, ...a); }; }
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch {} });
  await p.goto(`http://localhost:${s.address().port}/index.html?intro=0&grabadora=0`, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 200000 }); await p.evaluate(() => window.Malkevnia.preparada.then(() => 1));
  const signos = await p.evaluate(() => window.__g);
  for (const [k, q] of Object.entries(signos).sort((a, b) => a[1].t - b[1].t)) console.log(String(q.t).padStart(6), k, '|', Object.keys(q.c).join(''), '|', q.d);
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });

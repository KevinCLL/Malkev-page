// node dev/fotos.cjs <sitio.js> <salida> "nombre=js que hace la foto" …   (sirve la carpeta y usa la vista previa)
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const [, , sitio, salida, ...tomas] = process.argv, raiz = path.resolve(__dirname, '..'), TRES = process.env.TRES || '/tmp/banco/three';
const tipos = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/three/') ? path.join(TRES, u.slice(7)) : path.join(raiz, u); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); }); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 1120), height: +(process.env.H || 630) } });
  p.on('console', m => { if (!m.text().includes('GL Driver')) console.log('·', m.text()); }); let roto = false; p.on('pageerror', e => { roto = true; console.log('ERROR', e.stack || e.message); });
  await p.goto(`http://localhost:${srv.address().port}/dev/previo.html?sitio=../${sitio}${process.env.Q || ''}`);
  for (let i = 0; i < 300 && !roto; i++) { if (await p.evaluate('!!window.listo')) break; await new Promise(r => setTimeout(r, 200)); }
  if (!(await p.evaluate('!!window.listo'))) { console.log('no ha cargado'); await b.close(); srv.close(); return; }
  console.log(JSON.stringify(await p.evaluate('cuenta')));
  fs.mkdirSync(salida, { recursive: true });
  for (const t of tomas) { const i = t.indexOf('='), n = t.slice(0, i); const v = await p.evaluate(`(async()=>{ const x = await (${t.slice(i + 1)}); return x && x.triangles !== undefined ? { tris: x.triangles, calls: x.calls } : x; })()`); await p.screenshot({ path: path.join(salida, n + '.png') }); console.log(n, JSON.stringify(v)); }
  await b.close(); srv.close();
});

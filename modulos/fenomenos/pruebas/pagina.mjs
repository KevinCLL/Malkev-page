// Abre una página del módulo en Chromium sin cabeza y hace capturas tras esperar (bucle real con rAF).
// Dentro de un paso js: la coma se escribe § (las comas separan pasos).
//   node pruebas/pagina.mjs --pagina "index.html?intro=0" --pasos "2000,js:demo.lanzar('cometa'),2500,js:demo.avanzar(12),1200,shot:cometa" --out DIR [--w 1280 --h 720]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
let pw; for (const c of [process.env.PW_PATH, 'playwright', '/opt/node-tools/node_modules/playwright']) { if (!c) continue; try { pw = req(c); break; } catch { } }
const { chromium } = pw;
const MOD = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']); return acc; }, []));
const RAIZ = path.resolve(args.raiz || MOD), VENDOR = path.resolve(MOD, '..', 'vendor');   // --raiz sirve otra carpeta (por ejemplo, la nave unificada)
const W = +(args.w || 1280), H = +(args.h || 720);
const out = path.resolve(args.out || path.join(RAIZ, '..', 'capturas', 'demo'));
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((rq, res) => {
  const u = decodeURIComponent(new URL(rq.url, 'http://x').pathname); const f = path.join(RAIZ, u);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || (args.log && t === 'log')) logs.push(`[${t}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + (e.stack || e.message)));
await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (route) => {
  const u = new URL(route.request().url()).pathname.replace('/npm/three@0.160.0/', '');
  const f = u.startsWith('build/') ? path.join(VENDOR, 'three.module.js') : path.join(VENDOR, 'addons', u.replace('examples/jsm/', ''));
  if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'falta ' + f });
  route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) });
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
const port = srv.address().port;
await page.goto(`http://127.0.0.1:${port}/${args.pagina || 'index.html?intro=0'}`);
const pasos = String(args.pasos || '6000,shot:inicio').split(',');
for (const p of pasos) {
  if (/^\d+$/.test(p)) await page.waitForTimeout(+p);
  else if (p.startsWith('js:')) { try { const r = await page.evaluate(p.slice(3).replaceAll('§', ',')); if (r !== undefined) console.log('js →', JSON.stringify(r)); } catch (e) { console.log('js error', e.message); } }
  else if (p.startsWith('shot:')) { const f = path.join(out, p.slice(5) + '.png'); await page.screenshot({ path: f }); console.log('captura', f); }
}
if (logs.length) { console.log('--- consola:'); for (const l of [...new Set(logs)].slice(0, 50)) console.log(l); }
await browser.close(); srv.close();

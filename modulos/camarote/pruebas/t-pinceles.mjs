// Cuánto tarda la página en pintar cada papel, cuadro y portada del camarote. Con dos versiones, las alterna.
//   node t-pinceles.mjs <camarote.js> [otro camarote.js]        mediana de 9, en ms; el primero de cada tanda no cuenta
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module';
const S = process.env.S || '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad', lista = process.argv.slice(2), { chromium } = createRequire('/opt/')('playwright');
// el módulo no enseña sus pinceles: se le añade al servirlo una puerta para apuntar qué pinta cada atlas
const puerta = (t) => t.replace('  *pintar() {\n    const g = this.c.getContext', "  *pintar() {\n    (globalThis.__partes ||= []).push(...this.partes.map((x) => ({ ...x, atlas: this.w })));\n    const g = this.c.getContext");
const s = http.createServer((q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), m = u.match(/^\/v(\d+)\/camarote\.js$/), js = { 'content-type': 'text/javascript' };
  if (m) return r.writeHead(200, js).end(puerta(fs.readFileSync(lista[+m[1]], 'utf8')));
  const f = u.replace(/^\/v\d+\//, '/'), d = path.join(S, 'demo-pub', f === '/' ? 'index.html' : f), k = path.join(S, 'cdn/three', f.replace(/^\/three\//, '/'));
  for (const x of [d, k]) if (fs.statSync(x, { throwIfNoEntry: false })?.isFile()) return r.writeHead(200, { 'content-type': x.endsWith('.html') ? 'text/html' : 'text/javascript' }).end(fs.readFileSync(x)); r.writeHead(404).end(); }).listen(4992);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), R = [];
for (let i = 0; i < lista.length; i++) {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('error', e.message.slice(0, 200)));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(S, 'cdn/three', new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(`http://localhost:4992/v${i}/`); await p.waitForFunction(() => globalThis.__partes?.length > 20, null, { timeout: 90e3 }); await p.waitForTimeout(3000);
  R.push(await p.evaluate(() => { const lee = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; }, med = (l) => l.sort((a, b) => a - b)[l.length >> 1];
    return __partes.map(({ r: [, , w, h], pinta, atlas }) => { const T = []; for (let k = 0; k < 10; k++) { const t0 = performance.now(), c = lee(w, h); pinta(c); c.getContext('2d').getImageData(0, 0, 1, 1); if (k) T.push(performance.now() - t0); } return { q: `${atlas} ${w}×${h} ${pinta.name || ''}`, ms: med(T) }; }); })); await p.close();
}
const n = R[0].length; for (let k = 0; k < n; k++) console.log(R.map((x) => x[k]?.ms.toFixed(1).padStart(7)).join(' '), ' ', R[0][k].q); console.log(R.map((x) => x.reduce((a, y) => a + y.ms, 0).toFixed(1).padStart(7)).join(' '), '  en total');
await b.close(); s.close(); process.exit(0);

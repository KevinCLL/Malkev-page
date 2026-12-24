// Arranca un servidor estático y un Chromium con three.js servido desde node_modules local (sin red).
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const RAIZ = process.env.RAIZ || path.resolve(__dirname, '../..');
const NM = process.env.NM || path.resolve(__dirname, 'node_modules');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css' };
function servidor() {
  return new Promise((ok) => {
    const s = http.createServer((q, r) => {
      const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('no'); }
      r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}` }));
  });
}
async function abrir(ruta, { w = 1280, h = 760, dpr = 1, movil = false, antes = null, args = [] } = {}) {
  if (!fs.existsSync(path.join(NM, 'three/build/three.module.js'))) throw new Error(`Falta three@0.160.0 en ${NM}. Di dónde está con NM=/ruta/node_modules.`);
  const { s, url } = await servidor();
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...args] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: movil, isMobile: movil });
  const page = await ctx.newPage();
  const consola = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consola.push(`[${m.type()}] ${m.text()}`.slice(0, 1500)); });
  page.on('pageerror', (e) => consola.push('[pageerror] ' + e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (ruta2) => {
    const f = path.join(NM, 'three', new URL(ruta2.request().url()).pathname.replace('/npm/three@0.160.0/', ''));
    if (!fs.existsSync(f)) return ruta2.fulfill({ status: 404, body: '' });
    return ruta2.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
  });
  page.setDefaultTimeout(600000);
  if (antes) await page.addInitScript(antes);
  await page.goto(/^https?:/.test(ruta) ? ruta : url + ruta);
  return { page, consola, url, cerrar: async () => { await b.close(); s.close(); } };
}
module.exports = { abrir };

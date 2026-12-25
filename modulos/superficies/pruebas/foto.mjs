// node foto.mjs <prefijo-salida> "<query>" '<json de vistas>' [w] [h]
// Una sola carga del planeta y una foto por vista. Cada vista: { n, hora, x, z, yaw, pitch, alt, antes, despues, pasos }
import { createRequire } from 'node:module'; import fs from 'node:fs';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const [pre, query, vistasJ, w = 960, h = 540] = process.argv.slice(2);
const DEPS = process.env.DEPS; const PUERTO = process.env.PUERTO || 8790;
const vistas = JSON.parse(vistasJ);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1) });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (route) => { const rel = route.request().url().split('three@0.160.0/')[1]; try { route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); } catch { route.fulfill({ status: 404, body: '' }); } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
if (process.env.MOD) await page.route('**/modulos/superficies/superficies.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(process.env.MOD) })); // otra versión, para comparar
const logs = [];
page.on('console', (m) => { const t = m.type(), x = m.text(); if (/GPU stall|GL Driver Message/.test(x)) return; if (t === 'error' || t === 'warning' || x.startsWith('[sp]')) logs.push(`[${t}] ${x.slice(0, 1500)}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
const t0 = Date.now();
try {
  await page.goto(`http://localhost:${PUERTO}/test/foto.html?${query}`, { waitUntil: 'load' });
  for (let i = 0; i < 80 && !(await page.evaluate(() => window.__pagina === true)); i++) { if (logs.some((l) => l.startsWith('[pageerror]'))) throw new Error('la página no arranca'); await new Promise((r) => setTimeout(r, 250)); }
  console.log('carga', JSON.stringify(await page.evaluate(() => window.cargar())));
  for (const [i, v] of vistas.entries()) {
    const r = await page.evaluate((x) => window.vista(x), v);
    await page.screenshot({ path: `${pre}-${v.n ?? i}.png`, timeout: 60000 });
    console.log(v.n ?? i, JSON.stringify(r));
  }
} catch (e) { logs.push('[fallo] ' + e.message.slice(0, 600)); }
console.log(logs.slice(0, 40).join('\n'));
console.log('tiempo', ((Date.now() - t0) / 1000).toFixed(1) + 's');
await browser.close();

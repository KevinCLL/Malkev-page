// node snap.mjs <url> <out.png> [w] [h] [waitExpr] [timeoutMs]
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const [url, out, w = 960, h = 540, waitExpr = 'window.__listo === true', tmo = 120000] = process.argv.slice(2);
const DEPS = '/tmp/claude-0/-home-user/b02df52a-987e-55ba-bddf-ed16dcafcd89/scratchpad/deps/node_modules/three/';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, async (route) => {
  const u = route.request().url(); const rel = u.split('three@0.160.0/')[1];
  try { const fs = await import('node:fs'); route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); } catch (e) { route.fulfill({ status: 404, body: '' }); }
});
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
const logs = [];
page.on('console', (m) => { const t = m.type(); if (t === 'error' || t === 'warning' || m.text().startsWith('[sp]')) logs.push(`[${t}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
try { await page.waitForFunction(waitExpr, null, { timeout: +tmo, polling: 500 }); } catch (e) { logs.push('[timeout] ' + waitExpr); }
await page.screenshot({ path: out });
const info = await page.evaluate(() => window.__info || null).catch(() => null);
console.log(logs.slice(0, 30).join('\n'));
if (info) console.log('info:', JSON.stringify(info));
console.log('tiempo', ((Date.now() - t0) / 1000).toFixed(1) + 's');
await browser.close();

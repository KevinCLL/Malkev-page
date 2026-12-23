// Captura headless (Chromium + SwiftShader). Uso:
//   node snap.js <url> [--w 960] [--h 540] [--until "expr"] [--wait ms] [--eval "js"] [--shots "js => a.png ;; js => b.png"] [--out x.png] [--log all] [--after ms] [--touch]
const { chromium } = require('playwright');
const args = process.argv.slice(2), url = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: +opt('w', 960), height: +opt('h', 540) }, deviceScaleFactor: +opt('dpr', 1), hasTouch: args.includes('--touch'), isMobile: args.includes('--touch') });
  const page = await ctx.newPage();
  // el CDN se sirve desde node_modules para probar sin red
  const fs = require('fs'), path = require('path');
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => {
    const f = path.join(opt('nm', 'node_modules'), 'three', decodeURIComponent(new URL(r.request().url()).pathname.split('three@0.160.0/')[1]));
    if (fs.existsSync(f)) r.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); else r.continue();
  });
  page.on('console', m => { const t = m.type(); if (t === 'error' || t === 'warning' || opt('log', '') === 'all') console.log(`[${t}] ${m.text().slice(0, 1500)}`); });
  page.on('pageerror', e => console.log('[pageerror] ' + (e.stack || e.message)));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  const until = opt('until', 'window.__listo');
  try { await page.waitForFunction(until, null, { timeout: +opt('timeout', 90000), polling: 200 }); } catch (e) { console.log('[snap] --until no se cumplió: ' + until); }
  await page.waitForTimeout(+opt('wait', 300));
  const run = async code => { try { const r = await page.evaluate(code); if (r !== undefined && r !== null) console.log('[eval] ' + (typeof r === 'string' ? r : JSON.stringify(r))); } catch (e) { console.log('[eval error] ' + e.message.slice(0, 800)); } };
  if (opt('eval')) await run(opt('eval'));
  const shots = opt('shots');
  if (shots) for (const part of shots.split(';;')) { const i = part.lastIndexOf('=>'); await run(part.slice(0, i).trim()); await page.waitForTimeout(+opt('after', 150)); await page.screenshot({ path: part.slice(i + 2).trim() }); }
  if (opt('out')) await page.screenshot({ path: opt('out') });
  console.log('[snap] ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });

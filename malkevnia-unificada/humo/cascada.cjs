// Cascada de descargas del arranque: qué se pide, cuándo y cuánto, con una red de verdad simulada.
//   node humo/cascada.cjs <url> [--rtt 60] [--mbps 30] [--lista]
const { chromium } = require('playwright');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : (a[i + 1] ?? true); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), cdp = await p.context().newCDPSession(p);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const rtt = +op('rtt', 60), mbps = +op('mbps', 30); if (rtt) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: mbps * 125000, uploadThroughput: 1250000 });
  const r = new Map(); let t0 = 0;
  cdp.on('Network.requestWillBeSent', e => { t0 ||= e.timestamp; r.set(e.requestId, { u: e.request.url, a: e.timestamp - t0, t: e.type, ini: e.initiator?.type }); });
  cdp.on('Network.loadingFinished', e => { const q = r.get(e.requestId); if (q) { q.b = e.timestamp - t0; q.kb = e.encodedDataLength / 1024; } });
  await p.addInitScript(() => { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); window.__h = {}; for (const e of ['ready', 'modules', 'loaded']) addEventListener('malkevnia:' + e, () => { window.__h[e] ??= Math.round(performance.now()); }); });
  await p.goto(a.find(x => /^https?:/.test(x)), { waitUntil: 'commit' });
  for (let i = 0; i < 240; i++) { if (await p.evaluate(() => window.__h?.loaded).catch(() => 0)) break; await p.waitForTimeout(250); }
  const h = await p.evaluate(() => window.__h), l = [...r.values()].filter(q => q.a * 1000 < (h.loaded || 1e9)).sort((x, y) => x.a - y.a);
  const js = l.filter(q => /\.m?js(\?|$)/.test(q.u) || q.t === 'Script');
  console.log(JSON.stringify(h), `peticiones ${l.length}, ${(l.reduce((s, q) => s + (q.kb || 0), 0) / 1024).toFixed(1)} MB · js ${js.length}, ${(js.reduce((s, q) => s + (q.kb || 0), 0) / 1024).toFixed(1)} MB, último empieza a los ${Math.max(...js.map(q => q.a)).toFixed(2)} s y acaba a los ${Math.max(...js.map(q => q.b || 0)).toFixed(2)} s`);
  if (a.includes('--lista')) for (const q of l) console.log(q.a.toFixed(2).padStart(6), (q.b || 0).toFixed(2).padStart(6), String(Math.round(q.kb || 0)).padStart(6) + ' KB', (q.t || '').slice(0, 6).padEnd(6), q.u.replace(/^https?:\/\/[^/]+\//, m => (/127|localhost/.test(m) ? '' : m)).slice(0, 110));
  await b.close();
})();

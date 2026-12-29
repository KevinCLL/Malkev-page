// carga.cjs URL [veces]: lo que tarda la página como en un móvil con 4G: portada lista, lo del principio descargado y el cuarto a la vista
const { chromium } = require('playwright'); const [, , url, veces = '3'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), T = [];
  for (let i = 0; i < +veces; i++) {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), p = await c.newPage(), s = await c.newCDPSession(p);
    await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: +(process.env.RTT || 120), downloadThroughput: +(process.env.MBPS || 9) * 125000, uploadThroughput: 3e6 / 8, connectionType: 'cellular4g' }); if (process.env.CPU) await s.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
    let n = 0, bytes = 0; s.on('Network.loadingFinished', e => { n++; bytes += e.encodedDataLength; });
    await p.goto(url, { waitUntil: 'commit' }); await p.waitForFunction(() => window.portadaLista && !document.getElementById('entra').disabled, null, { polling: 30, timeout: 90000 });
    const lista = await p.evaluate(() => performance.now()), n1 = n, b1 = bytes; await p.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('cuarto.luz.json') && r.responseEnd > 0), null, { polling: 50, timeout: 90000 }); const luz = await p.evaluate(() => Math.max(...performance.getEntriesByType('resource').map(r => r.responseEnd)));
    const pinta = await p.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime); let cuarto = null;
    if (!process.env.SOLO_PORTADA) { const t0 = await p.evaluate(() => performance.now()); await p.tap('#entra'); await p.waitForFunction(() => window.H?.M.sitio && document.querySelector('.hs') && !document.querySelector('.hs-carga:not(.fuera)'), null, { timeout: 120000, polling: 50 }); cuarto = await p.evaluate(() => performance.now()) - t0; }
    T.push([pinta, lista, luz, cuarto].map(x => x == null ? null : Math.round(x))); if (!i) console.log('peticiones hasta la portada', n1, 'KB', Math.round(b1 / 1024)); await c.close();
  }
  const m = k => { const v = T.map(t => t[k]).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; }; console.log(url.replace(/.*localhost/, ''), 'pinta', m(0), '· portada lista', m(1), '· principio descargado', m(2), '· de Empezar al cuarto', m(3), JSON.stringify(T)); await b.close();
})().catch(e => { console.log('FALLO', e.message.slice(0, 500)); process.exit(1); });

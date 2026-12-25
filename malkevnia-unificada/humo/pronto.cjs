// Pulsar EMBARCAR en cuanto se ve, cuando aún no han llegado los módulos: el botón tiene que contar lo que falta y embarcar solo, sin perder el clic.
// Con varias conexiones, y con un servidor de letras que no contesta nunca (LETRAS), que no puede dejar la página en blanco ni la nave sin arrancar.
//   node humo/pronto.cjs http://localhost:8810/index.html
const { chromium } = require('playwright'), url = process.argv[2], hash = process.argv[3] || '';
const CASOS = [['rápida', 10, 300], ['móvil', 100, 10], ['lenta', 300, 2], ['móvil, sin letras', 100, 10, true], ['móvil, con cinemática', 100, 10, false, true]];
(async () => {
  let mal = 0; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [nombre, ms, megas, mudas, cine] of CASOS) {
    const c = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await c.newPage(), fallos = [], colgadas = []; p.on('pageerror', e => fallos.push(e.message.slice(0, 160)));
    if (mudas) await p.route(/fonts\.(googleapis|gstatic)|\.woff2/, r => { colgadas.push(r.request().url().split('/').pop()); });   // ni sí ni no
    const cdp = await c.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: ms, downloadThroughput: megas * 125000, uploadThroughput: megas * 125000 });
    await p.addInitScript(() => { window.__e = { oye: 0, sube: 0 }; addEventListener('malkevnia:start', () => { __e.sube ||= Math.round(performance.now()); });
      // en cuanto el botón está pintado, un clic de verdad en el DOM; y cuándo lo escucha alguien
      const mira = () => { const g = document.getElementById('go'); if (g?.getBoundingClientRect().width && performance.getEntriesByName('first-contentful-paint').length) { __e.ve = Math.round(performance.now()); g.click(); __e.dice = g.textContent; return; } requestAnimationFrame(mira); }; requestAnimationFrame(mira); });
    const u = new URL(url); if (!cine) u.searchParams.set('intro', '0'); u.searchParams.set('preset', 'bajo'); u.hash = hash; const t = Date.now(); await p.goto(u.href, { waitUntil: 'commit' });
    const sube = await p.waitForFunction(() => window.__e.sube, null, { timeout: 180000 }).then(() => true, () => false), e = await p.evaluate(() => window.__e), bien = sube && /Preparando/.test(e.dice || '') && !fallos.length; if (!bien) mal++;
    console.log(bien ? 'ok   ' : 'FALLO', nombre.padEnd(22), `se ve a los ${e.ve} ms, el botón dice «${e.dice}» y embarca solo a los ${((e.sube || Date.now() - t) / 1000).toFixed(1)} s`, mudas ? `(letras sin respuesta: ${colgadas.length})` : '', fallos.join(' | ')); await c.close();
  }
  await b.close(); console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

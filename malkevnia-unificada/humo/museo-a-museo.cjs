// De un museo a otro con Malkevnia.ir, pidiendo el segundo nada más aterrizar en el primero. En la 1.9.4, entre los 0,4 y los 1,1 s dejaba la pantalla
// 20 s en negro: la bajada al primero no se daba por terminada hasta que acababan de ensayarse sus paneles.
//   node humo/museo-a-museo.cjs http://localhost:8810/index.html [ms…]
const { chromium } = require('playwright'); const [url, ...ms] = process.argv.slice(2);
(async () => {
  let mal = 0;
  for (const m of ms.length ? ms : ['0', '200', '600', '1000']) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
    const u = new URL(url); u.searchParams.set('intro', '0'); u.hash = 'museo-izaro'; await p.goto(u.href, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(400);
    const r = await p.evaluate(ms => new Promise(fin => {
      const M = window.Malkevnia; let pedido = false;
      addEventListener('malkevnia:mode', e => {
        if (e.detail?.mode !== 'superficie' || pedido) return; pedido = true;
        setTimeout(async () => { const t0 = performance.now(); await M.ir('museo=gelida'); fin({ tarda: Math.round(performance.now() - t0), modo: M.modos.actual, id: M.modos.id, museos: document.querySelectorAll('#surf').length }); }, ms);
      });
      document.getElementById('go').click();
    }), +m);
    const bien = r.tarda < 15000 && r.id === 'gelida' && r.museos === 1 && !err.length; if (!bien) mal++;
    console.log(bien ? 'ok   ' : 'FALLO', `Gélida, pedida a los ${m} ms de aterrizar en Izaro: ${r.tarda} ms, acaba en ${r.modo} ${r.id}, ${r.museos} museo`, err.slice(0, 2).join(' | ')); await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

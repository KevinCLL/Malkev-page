// Esc nada más pedir un viaje por un enlace (Malkevnia.ir): el viaje se cierra y la pantalla no puede quedarse en negro. El segundo número es lo que
// tarda en volver a verse la nave; si la página está ocupada mientras se crea el viaje, el Esc llega antes de que `ir` haya mirado.
//   node humo/esc-pronto.cjs http://localhost:8810/index.html [enlace] [ms…]
const { chromium } = require('playwright'); const [url, enlace = 'modo=atlas', ...ms] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
  const u = new URL(url); u.searchParams.set('intro', '0'); await p.goto(u.href, { waitUntil: 'load' });
  await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.click('#go'); await p.waitForTimeout(3000);
  let mal = 0;
  for (const m of ms.length ? ms : ['20', '60', '130', '250', '600', '1000']) {
    const r = await p.evaluate(([enlace, ms]) => new Promise(fin => {
      const M = window.Malkevnia, t0 = performance.now(), esc = () => (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      let entro = 0; const no = M.bus.on('mode', d => { if (d?.mode !== 'nave' && !entro) { entro = performance.now(); setTimeout(esc, ms); } });
      M.ir(enlace).then(async () => {
        const abierta = Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 2500));
        no(); if (M.modos.salir) M.modos.salir(); await new Promise(r => setTimeout(r, 1500));
        fin({ ms, abierta, modo: M.modos.actual, negro: +getComputedStyle(document.getElementById('fade')).opacity });
      });
    }), [enlace, +m]);
    const bien = r.abierta < 12000 && r.modo === 'nave' && r.negro < .05; if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', `Esc a los ${m} ms: la pantalla se abre a los ${r.abierta} ms, acaba en ${r.modo}`);
  }
  if (err.length) { mal++; console.log('FALLO', err.slice(0, 3).join(' | ')); }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); await b.close(); process.exit(mal ? 1 : 0);
})();

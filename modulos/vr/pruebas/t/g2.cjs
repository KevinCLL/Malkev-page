const L = require('./lib.cjs'); const { ok } = L;
(async () => {
  const { b, p, errs } = await L.abrir({ ctx: { viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' } });
  try {
    await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForFunction(() => window.__demo, null, { timeout: 40000 }); await L.esperar(p, 800); await L.foto(p, 'g7-inicio-vertical');
    await p.evaluate(() => document.querySelector('.screen').scrollTo(0, 99999)); await L.esperar(p, 300); await L.foto(p, 'g8-inicio-abajo'); await p.evaluate(() => document.querySelector('.screen').scrollTo(0, 0));
    await p.tap('#bCarton'); await p.waitForFunction(() => __demo.vr.active === 'carton', null, { timeout: 10000 }); await L.esperar(p, 1200); await L.foto(p, 'g9-vertical');
    ok(await p.evaluate(() => [...document.body.children].some(n => /Pon el móvil en horizontal/.test(n.textContent) && getComputedStyle(n).display === 'grid')), 'aviso de girar el móvil');
    await p.tap('button[aria-label="Salir del visor de cartón"]'); await L.esperar(p, 700); ok((await p.evaluate(() => __demo.vr.active)) === null, 'la ✕ funciona con el aviso delante');
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

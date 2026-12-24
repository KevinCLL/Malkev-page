// node apaga.cjs [carpeta]: al viajar desde los botones, la imagen empieza a apagarse antes de que la página se pare a montar el sistema nuevo. También: pulsar dos veces seguidas, pedir otro sistema
// por código a medio apagar, y cerrar la cartografía a medio apagar
const { chromium } = require('playwright');
(async () => {
  const mod = process.argv[2] || 'sistemas-estelares', browser = await chromium.launch(require('./navegador.cjs')), page = await browser.newPage({ viewport: { width: 1000, height: 600 } }), logs = [];
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) logs.push(m.text().slice(0, 200)); });
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function () {}; });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=media#crisol`); const llega = () => page.waitForFunction(() => window.listo && visor.sistema?.time > 0 && !visor.root.classList.contains('saltando'), null, { timeout: 60000, polling: 20 }); await llega(); await page.waitForTimeout(1200);
  const mira = (que) => page.evaluate(async (que) => {
    const c = visor.root.querySelector('canvas.mkv-c'), op = () => +getComputedStyle(c).opacity, s0 = visor.sistema.spec.seed, t0 = performance.now(), v = []; let montado = null;
    const paso = () => { v.push([Math.round(performance.now() - t0), +op().toFixed(2)]); if (montado === null && visor.sistema.spec.seed !== s0) montado = [Math.round(performance.now() - t0), +op().toFixed(2)]; };
    eval(que); while (performance.now() - t0 < 1500) { paso(); await new Promise((r) => requestAnimationFrame(r)); }
    return { de: s0, a: visor.sistema.spec.seed, montado, primeros: v.slice(0, 6) };
  }, que);
  console.log('Siguiente  ', JSON.stringify(await mira(`visor.root.querySelector('[data-act="next"]').click()`))); await llega();
  console.log('dos veces  ', JSON.stringify(await mira(`visor.root.querySelector('[data-act="next"]').click(); setTimeout(() => visor.root.querySelector('[data-act="next"]').click(), 10)`))); await llega();
  console.log('por código ', JSON.stringify(await mira(`visor.root.querySelector('[data-act="next"]').click(); setTimeout(() => visor.cargar('orion'), 20)`))); await llega(); console.log('   se queda en', await page.evaluate(() => visor.sistema.spec.seed));
  await page.evaluate(() => { visor.root.querySelector('[data-act="next"]').click(); setTimeout(() => visor.dispose(), 10); }); await page.waitForTimeout(800); console.log('cerrar a medio apagar', logs.length ? logs : 'sin errores'); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

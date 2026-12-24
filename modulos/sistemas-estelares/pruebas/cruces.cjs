// node cruces.cjs [vueltas] [carpeta]: cruza el agujero de gusano varias veces y mira que no se quede nada sin soltar; después, lo interrumpe a media caída (otro sistema, cierre) y no debe fallar nada
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 220, height: 140 } }); const logs = []; page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?nave=1&mod=${process.argv[3] || 'sistemas-estelares'}&c=media#itaca`); await page.waitForFunction(() => window.listo, null, { polling: 100 });
  await page.evaluate(() => { window.pausa = (n) => new Promise((r) => setTimeout(r, n)); window.quieto = async () => { const t = performance.now(); while ((visor.root.classList.contains('saltando') || !(visor.sistema.time > 0)) && performance.now() - t < 20000) await pausa(20); await pausa(300); return Math.round(performance.now() - t); }; window.cuenta = () => { const i = visor.renderer.info; return { semilla: visor.sistema.spec.seed, prog: i.programs.length, geo: i.memory.geometries, tex: i.memory.textures, hijos: visor.scene.children.length }; }; });
  await page.evaluate(() => quieto()); console.log('al llegar      ', JSON.stringify(await page.evaluate(() => cuenta())));
  for (let k = 0; k < +(process.argv[2] || 3); k++) {
    const r = await page.evaluate(async () => { const s = visor.sistema.spec.seed, d = visor.sistema.bodies.find((b) => b.destino).destino.seed; visor.cruzar(); const t = performance.now(); while (visor.sistema.spec.seed === s && performance.now() - t < 20000) await pausa(5); const caida = Math.round(performance.now() - t), espera = await quieto(); const c = cuenta(); visor.cargar('itaca'); await quieto(); return { bien: c.semilla === d, caida, espera, alli: c, deVuelta: cuenta() }; });
    console.log(`cruce ${k + 1}`, JSON.stringify(r));
  }
  console.log('otro sistema a media caída ->', JSON.stringify(await page.evaluate(async () => { visor.cruzar(); await pausa(700); visor.cargar('goliat'); await quieto(); await pausa(1500); return cuenta(); })));
  console.log('y de vuelta                ->', JSON.stringify(await page.evaluate(async () => { visor.cargar('itaca'); await quieto(); return cuenta(); })));
  console.log('pulsar dos veces cruzar    ->', JSON.stringify(await page.evaluate(async () => { const s = visor.sistema.spec.seed; visor.cruzar(); await pausa(200); visor.cruzar(); const t = performance.now(); while (visor.sistema.spec.seed === s && performance.now() - t < 20000) await pausa(5); await quieto(); return cuenta(); })));
  await page.evaluate(async () => { visor.cargar('itaca'); await quieto(); visor.cruzar(); await pausa(500); visor.dispose(); await pausa(3000); }); console.log('cierre a media caída', logs.filter((x) => !/KHR_|swiftshader/i.test(x))); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

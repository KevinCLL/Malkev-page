// node masa.cjs <prefijo> <segundos> <calidad>: carga semillas seguidas en una página pequeña y apunta errores y NaN
const { chromium } = require('playwright');
(async () => {
  const [pre, seg, cal] = [process.argv[2] || 's', +(process.argv[3] || 40), process.argv[4] || 'media'];
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 300, height: 190 } });
  let actual = ''; const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/KHR_parallel|GPU stall|swiftshader|GL_CLOSE_PATH|Automatic fallback|GroupMarkerNotSet/i.test(m.text())) logs.push(actual + ' ' + m.type() + ': ' + m.text().slice(0, 260)); });
  page.on('pageerror', (e) => logs.push(actual + ' pageerror: ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=${cal}${process.env.EXO ? '&exo=1' : ''}#malkevnia`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
  const fin = Date.now() + seg * 1000; let n = 0; const clases = {};
  while (Date.now() < fin) {
    actual = pre + n;
    const r = await page.evaluate(async (s) => {
      const f0 = visor.renderer.info.render.frame; visor.cargar(s);
      await new Promise((ok) => { let k = 0; const t0 = performance.now(); const g = () => (++k > 8 || performance.now() - t0 > 2500 ? ok() : requestAnimationFrame(g)); g(); });
      const c = visor.camera.position, sp = visor.sistema.spec;
      return { ok: [c.x, c.y, c.z].every(Number.isFinite) && visor.sistema.bodies.every((b) => [b.position.x, b.position.y, b.position.z].every(Number.isFinite)), cl: sp.estrellas.map((e) => e.clase), portada: visor.sistema.portada().id, geo: visor.renderer.info.memory.geometries, tex: visor.renderer.info.memory.textures, fr: visor.renderer.info.render.frame - f0 };
    }, actual).catch((e) => ({ ok: false, err: e.message.slice(0, 200), cl: [] }));
    if (!r.ok) logs.push(actual + ' MAL ' + JSON.stringify(r)); r.cl.forEach((c) => clases[c] = (clases[c] || 0) + 1);
    if (n % 12 === 0) console.log(actual, 'geo', r.geo, 'tex', r.tex, 'fr', r.fr); n++;
  }
  console.log('semillas:', n, 'clases:', Object.keys(clases).length, 'errores:', logs.length); logs.slice(0, 8).forEach((l) => console.log(l));
  await browser.close();
})();

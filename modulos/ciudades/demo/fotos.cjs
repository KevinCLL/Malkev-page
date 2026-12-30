// fotos.cjs · Hace las fotos de la portada desde los propios sitios de ciudades.js: node modulos/ciudades/demo/fotos.cjs http://localhost:PUERTO CARPETA [ciudad] [sitio,sitio]
//   Con el servidor de modulos/historia/pruebas/servir.mjs en marcha. Deja PNG en CARPETA; fotos.py los pasa a JPEG en demo/fotos/. Tarda unos dos minutos por ciudad.
const { chromium } = require('playwright'), fs = require('fs'), [, , url, sal, solo, cuales] = process.argv;
(async () => {
  fs.mkdirSync(sal, { recursive: true }); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await p.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; }); p.on('pageerror', e => console.log('[error de página]', e.stack)); p.on('console', m => { if (/error|warn/.test(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); });
  await p.goto(`${url}/modulos/ciudades/demo/index.html?prueba=1&calidad=${process.env.CALIDAD || 'ultra'}`); await p.waitForFunction(() => window.demo); const todo = await p.evaluate(async () => { const { CIUDADES } = await import('./ciudades.js'); return Object.entries(CIUDADES).map(([c, d]) => [c, d.sitios.map(s => s[0])]); });
  for (const [c, l] of todo) { if (solo && solo !== c) continue; let ya = false; for (const k of l) { if (cuales && !cuales.split(',').includes(k)) continue; const t = Date.now(); await p.setViewportSize({ width: 1600, height: 900 });
    await p.evaluate(async ([c, k]) => { await demo.entra(c, k); if (!demo.dentro) throw new Error('no ha entrado'); demo.M.hud.muestra(false); demo.M.capitan.calma = true; document.getElementById('paso').hidden = true; document.getElementById('portada').hidden = true; if (demo.gato) demo.gato.raiz.visible = false; }, [c, k]);
    await p.evaluate(async (seg) => { await sitio.avanzar(seg); sitio.pintar(); }, ya ? 1.6 : 3); ya = true; await p.screenshot({ path: `${sal}/${c}-${k}-b.png` }); await p.setViewportSize({ width: 900, height: 1200 }); await p.evaluate(async () => { await sitio.avanzar(0.1); sitio.pintar(); }); await p.screenshot({ path: `${sal}/${c}-${k}-a.png` }); console.log(c, k, Date.now() - t, 'ms'); } }
  await b.close();
})();

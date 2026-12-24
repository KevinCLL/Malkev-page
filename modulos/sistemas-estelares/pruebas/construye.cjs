// node construye.cjs <prefijo> <cuantas>: monta muchos sistemas sin pintarlos, los avanza en el tiempo y busca errores, NaN y fugas
const { chromium } = require('playwright');
(async () => {
  const [pre, N] = [process.argv[2] || 'c', +(process.argv[3] || 80)];
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 200, height: 120 } }); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja` + (process.env.EXO ? '&exo=1' : '') + '#malkevnia'); await page.waitForFunction(() => window.listo); await page.evaluate(() => visor.stop());
  const r = await page.evaluate(async ({ pre, N }) => {
    const { systemSpec } = await import('./modulos/sistemas-estelares/generador.js'); const { buildSystem } = await import('./modulos/sistemas-estelares/sistemas-estelares.js');
    const THREE = await import('three'); const malos = []; let t = 0, max = 0; const portadas = {}; let n = 0; const T0 = performance.now(); const lentos = [];
    for (let i = 0; i < N && performance.now() - T0 < 45000; i++) {
      const seed = pre + i; const t0 = performance.now(); n++;
      try {
        const spec = systemSpec(seed); const sys = await buildSystem(spec, { detail: i % 2 ? 'media' : 'baja' }); const scene = new THREE.Scene(); scene.add(sys.group ?? sys.root ?? sys.object3d);
        const cam = new THREE.PerspectiveCamera(50, 1.6, .1, 30000); cam.position.set(20, 30, 60); cam.updateMatrixWorld();
        const p = sys.portada(); const b = sys.bodies.find((x) => x.id === p?.id); if (!b) malos.push(seed + ' portada sin cuerpo ' + JSON.stringify(p)); else { portadas[b.tipo ?? b.kind] = (portadas[b.tipo ?? b.kind] || 0) + 1; const v = new THREE.Vector3(1, .3, 0); b.vista?.(v, v.clone()); if (!Number.isFinite(v.x + v.y + v.z)) malos.push(seed + ' vista NaN'); }
        for (const e of [1, 60, 3650, 3650]) { sys.setTimeScale?.(e); sys.update(.05, cam); sys.update(.3, cam); }
        for (const x of sys.bodies) if (![x.position.x, x.position.y, x.position.z].every(Number.isFinite)) { malos.push(seed + ' posición NaN en ' + x.id); break; }
        scene.traverse((o) => { if (o.geometry?.attributes?.position) { const a = o.geometry.attributes.position.array; for (let k = 0; k < a.length; k += 97) if (!Number.isFinite(a[k])) { malos.push(seed + ' geometría NaN ' + (o.name || o.type)); break; } } });
        sys.dispose();
      } catch (e) { malos.push(seed + ' ' + e.message.slice(0, 160)); }
      const dt = performance.now() - t0; t += dt; if (dt > max) max = dt; if (dt > 500) lentos.push(seed + ':' + dt.toFixed(0));
    }
    return { n, media: +(t / n).toFixed(0), max: +max.toFixed(0), portadas, lentos: lentos.slice(0, 6), malos: malos.slice(0, 12), nMalos: malos.length };
  }, { pre, N });
  console.log(JSON.stringify(r), logs.slice(0, 5)); await browser.close();
})();

// node delante.cjs [prefijo] [cuantos]: con un agujero negro o de gusano detrás, ¿la lente sabe qué mundos y lunas tiene delante? (también exóticos y dobles)
const { chromium } = require('playwright');
(async () => {
  const [pre, N] = [process.argv[2] || 'd', +(process.argv[3] || 400)];
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 200, height: 120 } }); const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja&exo=1#malkevnia`); await page.waitForFunction(() => window.listo); await page.evaluate(() => visor.stop());
  const r = await page.evaluate(async ({ pre, N }) => {
    const { systemSpec } = await import('./modulos/sistemas-estelares/generador.js'); const { buildSystem } = await import('./modulos/sistemas-estelares/sistemas-estelares.js');
    const THREE = await import('three'); const T0 = performance.now(); const malos = [], grandes = []; let sistemas = 0, mundos = 0, lunas = 0, exoticos = 0, dobles = 0, lunasExo = 0, sinSitio = 0;
    for (let i = 0; i < N && performance.now() - T0 < 80000; i++) {
      const seed = pre + i, spec = systemSpec(seed);
      if (!(spec.estrellas.some((s) => s.clase === 'agujero-negro') || spec.anomalias.some((x) => x.tipo === 'agujero-de-gusano')) || !spec.planetas.length) continue;
      const sys = await buildSystem(spec, { detail: 'baja' }); sistemas++;
      const scene = new THREE.Scene(); scene.add(sys.group ?? sys.root); const cam = new THREE.PerspectiveCamera(50, 1.6, .01, 30000); sys.setTimeScale?.(0); sys.update(.05, cam);
      const lentes = []; scene.traverse((o) => { if (o.material?.uniforms?.uDelante) lentes.push(o); });
      if (!lentes.length) { malos.push(seed + ' sin lente'); sys.dispose(); continue; }
      const L = lentes[0], hueco = L.getWorldPosition(new THREE.Vector3());
      const prueba = (nombre, C, R) => {
        const dir = C.clone().sub(hueco); const d = dir.length(); dir.normalize(); cam.position.copy(C).addScaledVector(dir, R * 6); cam.lookAt(hueco); cam.updateMatrixWorld();
        const dH = cam.position.distanceTo(hueco), rL = L.geometry.boundingSphere ? L.geometry.boundingSphere.radius * L.getWorldScale(new THREE.Vector3()).x : 0;
        if (R * 6 > dH * .9) { sinSitio++; return; }
        L.onBeforeRender(visor.renderer, scene, cam, L.geometry, L.material, null);
        const n = L.material.uniforms.uCuantos.value, q = L.material.uniforms.uDelante.value.slice(0, n), hacia = C.clone().sub(cam.position).normalize();
        if (q.some((v) => ![v.x, v.y, v.z, v.w].every(Number.isFinite))) malos.push(seed + ' ' + nombre + ' NaN');
        const m = q.find((v) => new THREE.Vector3(v.x, v.y, v.z).dot(hacia) > 0.9995); if (!m) malos.push(`${seed} ${nombre} no está (n ${n}, dist al agujero ${dH.toFixed(1)}, radio ${R.toFixed(2)}, lente ${rL.toFixed(1)})`);
        else { const ang = Math.asin(1 / 6), a = Math.acos(m.w); if (a < ang * .95 || a > ang * 2.2) grandes.push(`${seed} ${nombre} ángulo ${(a * 57.3).toFixed(1)} esperado ${(ang * 57.3).toFixed(1)}`); }
      };
      for (const b of sys.bodies.filter((x) => x.tipo === 'planeta')) {
        const h = b.asa, exo = !!h.gravedad && !h.leerAlturas; mundos++; if (exo) exoticos++;
        const parejas = h.companions || []; if (parejas.length) dobles++;
        const e = h.group.getWorldScale(new THREE.Vector3()).x;
        prueba(b.id + (exo ? ' exo' : ''), (parejas.length ? h.mesh : h.group).getWorldPosition(new THREE.Vector3()), e);
        for (const c of parejas) prueba(b.id + ' compañero', c.group.getWorldPosition(new THREE.Vector3()), c.group.getWorldScale(new THREE.Vector3()).x);
        for (const l of h.moons || []) { lunas++; if (exo) lunasExo++; const nodo = l.group || l, r = l.radio ?? l.userData.luna.radio; prueba(b.id + (exo ? ' exo' : '') + ' luna', nodo.getWorldPosition(new THREE.Vector3()), nodo.getWorldScale(new THREE.Vector3()).x * r); }
      }
      sys.dispose();
    }
    return { sistemas, mundos, exoticos, dobles, lunas, lunasExo, sinSitio, nMalos: malos.length, malos: malos.slice(0, 14), conAnillosOAsi: grandes.length, ejemplo: grandes.slice(0, 4) };
  }, { pre, N });
  console.log(JSON.stringify(r, null, 1), logs.slice(0, 5)); await browser.close();
})();

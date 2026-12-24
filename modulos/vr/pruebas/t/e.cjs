const L = require('./lib.cjs'); const { ok } = L;
(async () => {
  const { b, p, errs } = await L.abrir();
  try {
    await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForFunction(() => window.__demo, null, { timeout: 40000 });
    await L.esperar(p, 1500); await L.foto(p, 'e0-inicio');
    await p.click('#bPantalla'); await L.esperar(p, 600);
    await p.evaluate(() => { Object.assign(__demo.player, { x: 6, z: 8.4, yaw: 0, pitch: 0 }); }); await L.esperar(p, 500); await L.foto(p, 'e1-pantalla');
    const lee = () => p.evaluate(() => new Promise(r => { const { renderer, scene, camera, vr } = __demo; requestAnimationFrame(() => { vr.render(scene, camera); const gl = renderer.getContext(), px = new Uint8Array(4), out = []; for (const [x, y] of [[.5, .3], [.1, .5], [.95, .5], [.5, .1], [.9, .8]]) { gl.readPixels(Math.floor(gl.drawingBufferWidth * x), Math.floor(gl.drawingBufferHeight * y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push([...px].slice(0, 3).join(',')); } r(out); }); }));
    console.log('pantalla', JSON.stringify(await lee()));
    await p.evaluate(() => document.getElementById('vrBtn').click()); await p.click('#bEmu'); await p.waitForFunction(() => __demo.vr.active === 'xr', null, { timeout: 40000 }); await L.esperar(p, 1800);
    await p.evaluate(() => { __demo.emu.estado.ayuda = false; __demo.emu.estado.fijas = {}; }); await L.esperar(p, 3000); await L.foto(p, 'e2-xr');
    console.log(await p.evaluate(() => { const r = __demo.renderer; const s = r.xr.getSession(); return JSON.stringify({ out: r.outputColorSpace, tm: r.toneMapping, exp: r.toneMappingExposure, layers: !!s.renderState.layers, base: s.renderState.baseLayer?.constructor.name, fb: r.getRenderTarget()?.texture?.colorSpace, fov: r.xr.getCamera().cameras[0].projectionMatrix.elements.slice(0, 6) }); }));
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

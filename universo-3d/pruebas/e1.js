// strict mode (pow/log/atan like Direct3D) over the seven worlds: node drive.js e1.js 641 401 1 0 local.html ids views
module.exports = async ({ pg, open, log, args }) => {
  const ids = (args[6] || 'thalassa').split(','), n = +(args[7] || 40);
  await pg.addInitScript({ path: '../estricto/estricto.js' });
  await open(); await pg.evaluate(() => window.__u.complete);
  await pg.evaluate(() => { const u = window.__u; u.renderer.setAnimationLoop(null); window.__estricto.culpar = true; });
  log('al cargar:', await pg.evaluate(() => { const r = window.__estricto.resumen(); window.__estricto.limpiar(); return r; }));
  for (const id of ids) { const t0 = Date.now();
    if (id === 'tunel') { await pg.evaluate(() => { window.__u.goToPlanet('verdalia', { instant: true }); window.__u.goToPlanet('brasa'); }); for (let k = 0; k < n; k++) await pg.evaluate(() => { for (let i = 0; i < 5; i++) window.__u._step(1 / 30); window.__u._step(1 / 60, true); }); }
    else { await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id);
      for (let v = 0; v < n; v++) await pg.evaluate(([v, n]) => { const u = window.__u, ctl = u._controls; u._step(1 / 60); const tgt = ctl.target, a = v * 2.39996, y = 0.97 * Math.cos(Math.PI * (v + 0.5) / n), rr = Math.sqrt(1 - y * y), k = [0.02, 0.35, 0.8, 0.12, 0.55][v % 5], d = ctl.minDistance * 1.01 + (ctl.maxDistance - ctl.minDistance) * k;
        u.camera.position.set(tgt.x + Math.cos(a) * rr * d, tgt.y + y * d, tgt.z + Math.sin(a) * rr * d); u.camera.lookAt(tgt); ctl.update(0); for (let i = 0; i < 2; i++) u._step(1 / 60); u._step(1 / 60, true); if (window.__estricto._busca) u._step(0, true); }, [v, n]); }
    log(id, ((Date.now() - t0) / 1000).toFixed(0) + ' s', await pg.evaluate(() => { const r = window.__estricto.resumen(); window.__estricto.limpiar(); return r; })); }
  const f = await pg.evaluate(() => window.__estricto.fallidos); if (f.length) log('sin modo estricto:', JSON.stringify(f).slice(0, 600));
};

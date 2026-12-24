// Full tour, deterministic: launch, all 7 warps, ship position on every step, screenshots on demand
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  await open(); await pg.evaluate(() => window.__u.complete);
  await pg.evaluate(() => { const u = window.__u; u.renderer.setAnimationLoop(null); window.__ev = []; u.on('planet', (e) => __ev.push('P:' + e.id)); u.on('jump', (e) => __ev.push('J:' + e.from + '>' + e.to)); return u.launch(); });
  await pg.waitForTimeout(1500);
  const r = await pg.evaluate(async () => {
    const u = window.__u, out = []; const V = u.camera.position.constructor; const v = new V();
    let worst = { off: 0 }, n = 0, bad = 0, minGap = 1e9;
    for (let leg = 0; leg < 7; leg++) {
      const L = { leg, maxAbsX: 0, maxAbsY: 0, behind: 0, frames: 0, minZ: 1e9, maxZ: 0 };
      for (let i = 0; i < 60 * 14; i++) {
        u._step(1 / 60, false); const s = u._state();
        s.ship.updateMatrixWorld(true); v.setFromMatrixPosition(s.ship.matrixWorld).applyMatrix4(u.camera.matrixWorldInverse); const z = -v.z; v.applyMatrix4(u.camera.projectionMatrix);
        L.frames++; if (z < 0) L.behind++; L.maxAbsX = Math.max(L.maxAbsX, Math.abs(v.x)); L.maxAbsY = Math.max(L.maxAbsY, Math.abs(v.y)); L.minZ = Math.min(L.minZ, z); L.maxZ = Math.max(L.maxZ, z);
        if (!s.travel && s.current === leg) break;
      }
      out.push(L); for (let i = 0; i < 60; i++) u._step(1 / 60, false);
      if (leg < 6) u.goToPlanet(leg + 1); await new Promise((r) => setTimeout(r, 0));
    }
    return { out, ev: window.__ev };
  });
  for (const L of r.out) log(JSON.stringify(Object.fromEntries(Object.entries(L).map(([k, v]) => [k, +v.toFixed(2)]))));
  log(r.ev.join(' '));
};

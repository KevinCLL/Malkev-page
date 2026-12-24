// sun near the limb: node drive.js s5.js W H DPR MOB PAGE id angleDeg elevDeg dist tag
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  const [id, list, ele, dist, tag] = [args[6] || 'thalassa', (args[7] || '8,14,18,30').split(',').map(Number), +(args[8] || 0), +(args[9] || 0), args[10] || 'sun'];
  const ids = ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo'], suns = [[0.85, 0.22, 0.48], [-0.6, 0.3, 0.75], [0.3, 0.15, -1.0], [-0.9, 0.35, -0.2], [0.7, -0.2, 0.7], [1.0, 0.18, 0.15], [0, 1, 0]];
  await open(); await pg.evaluate(() => window.__u.complete); await pg.evaluate(() => window.__u.renderer.setAnimationLoop(null));
  await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id); await pg.waitForTimeout(1400);
  const i = ids.indexOf(id);
  for (const a of list) {
    await pg.evaluate(([i, sun, a, ele, dist]) => { const u = window.__u, c = u.camera, V = c.position.constructor; const P = new V(Math.sin(i * 1.35) * 4200, Math.cos(i * 0.9) * 900 - 300, -i * 5200);
      const d = new V(...sun).normalize().negate(); d.applyAxisAngle(new V(0, 1, 0), a * Math.PI / 180); const r = new V().crossVectors(new V(0, 1, 0), d).normalize(); d.applyAxisAngle(r, -ele * Math.PI / 180);
      const R = dist || c.position.distanceTo(P); c.position.copy(P).addScaledVector(d, R); c.lookAt(P); }, [i, suns[i], a, ele, dist]);
    await steps(20, 1 / 30, true); await shot(tag + '-' + id + '-' + a); const s = await st(); log(id, a, 'exp', s.exposure.toFixed(2), 'sun', s.sun.map((x) => x.toFixed(2)).join(','));
  }
};

// screenshots along a leg: node drive.js s3.js W H DPR MOB PAGE leg t1,t2,...   (leg = destination index; starts teleported at leg-1)
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  const leg = +(args[6] ?? 1), times = (args[7] || '0.8,2.2,3.5,5,7,8,9,11').split(',').map(Number), tag = args[8] || 'leg' + leg;
  await open(); await pg.evaluate(() => window.__u.complete);
  await pg.evaluate(async (leg) => { const u = window.__u; u.renderer.setAnimationLoop(null); if (leg > 0) { await u.goToPlanet(leg - 1, { instant: true }); for (let i = 0; i < 30; i++) u._step(1 / 60); await u.goToPlanet(leg); } else await u.launch(); }, leg);
  await pg.waitForTimeout(1500);
  let t = 0; const S = 1 / 60;
  for (const k of times) {
    const n = Math.max(1, Math.round((k - t) / S)); await steps(n, S, true); t += n * S;
    await shot(tag + '-' + String(k).replace('.', '_'));
    const s = await st(); log(k, 'warp', s.warp.toFixed(2), 'tunnel', s.tunnelI.toFixed(2), 'travel', !!s.travel, 'exp', s.exposure.toFixed(2), 'sun', s.sun.map((x) => x.toFixed(2)).join(','));
  }
};

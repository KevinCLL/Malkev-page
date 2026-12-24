// arrival views: node drive.js s4.js W H DPR MOB PAGE ids seconds tag hud(1/0)
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  const ids = (args[6] || 'thalassa,verdalia,brasa,gelida,opalia,izaro,abismo').split(','), sec = +(args[7] || 6), tag = args[8] || 'arr', hud = args[9] !== '0', extra = args[10];
  await open(); await pg.evaluate(() => window.__u.complete); await pg.evaluate(() => window.__u.renderer.setAnimationLoop(null));
  for (const id of ids) {
    await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id);
    if (id === ids[0]) await pg.waitForTimeout(1500);
    if (!hud) await pg.evaluate(() => document.querySelector('[data-k=hud]').classList.add('uv-off'));
    if (extra) await pg.evaluate((x) => { const u = window.__u; new Function('u', x)(u); }, extra);
    await steps(Math.round(sec * 30), 1 / 30, true); await pg.waitForTimeout(900); await steps(1, 1 / 60, true);
    await shot(tag + '-' + id); const s = await st(); log(id, 'exp', s.exposure.toFixed(2), 'sun', s.sun.map((x) => x.toFixed(2)).join(','));
  }
};

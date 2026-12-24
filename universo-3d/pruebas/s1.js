module.exports = async ({ pg, shot, steps, st, open, log }) => {
  await open(); await pg.waitForTimeout(300);
  await shot('intro-cargando');
  const t = Date.now(); await pg.evaluate(() => window.__u.complete); log('ready in', Date.now() - t, 'ms');
  await pg.waitForTimeout(400); await shot('intro-lista');
  log(JSON.stringify(await st()));
  log('focus:', await pg.evaluate(() => document.activeElement?.dataset?.k));
};

module.exports = async ({ pg, shot, steps, st, open, log }) => {
  await open('#gelida'); await pg.evaluate(() => window.__u.complete); await pg.waitForTimeout(1500); log('con #gelida:', (await st()).current, await pg.evaluate(() => location.hash));
  await pg.evaluate(() => { __u.renderer.setAnimationLoop(null); location.hash = 'opalia'; }); await pg.waitForTimeout(100); log('cambio de hash:', JSON.stringify((await st()).travel)); for (let i = 0; i < 45; i++) await steps(15); await pg.waitForTimeout(50); log((await st()).current, await pg.evaluate(() => location.hash)); await steps(90, 1 / 30, true); await pg.waitForTimeout(700); await shot('movil-opalia');
  await pg.evaluate(() => document.querySelector('[data-k=more]').click()); await steps(90, 1 / 30, true); await pg.waitForTimeout(300); await shot('movil-opalia-ficha');
};

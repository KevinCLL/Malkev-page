// the page exactly as the artifact serves it (three comes from the CDN address, answered here from node_modules): opens, flies, visits two worlds and comes back to an address with a world in it
const fs = require('fs'), path = require('path');
module.exports = async ({ pg, shot, st, log }) => {
  await pg.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => { const f = path.join(__dirname, 'node_modules/three', r.request().url().split('three@0.160.0/')[1]); r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); });
  const t = Date.now(); await pg.goto('http://localhost:8767/index.html', { waitUntil: 'load' });
  await pg.waitForFunction(() => { const b = document.querySelector('[data-k=go]'); return b && !b.disabled; }, null, { timeout: 90000 }); log('botón encendido a los', Date.now() - t, 'ms'); await shot('pub-1');
  await pg.click('[data-k=go]'); await pg.waitForTimeout(300); log('despega', JSON.stringify((await st()).travel)); await pg.evaluate(async () => { __u.renderer.setAnimationLoop(null); for (let i = 0; i < 300; i++) __u._step(1 / 30); __u._step(1 / 30, true); }); await pg.waitForTimeout(800); await shot('pub-2'); log('en', (await st()).current, await pg.evaluate(() => location.hash));
  await pg.goto('http://localhost:8767/index.html?x=1#izaro', { waitUntil: 'load' }); const t2 = Date.now(); await pg.waitForFunction(() => window.__u?.current >= 0, null, { timeout: 90000 }); log('#izaro abre en Izaro a los', Date.now() - t2, 'ms', (await st()).done.join(' ')); await pg.waitForTimeout(1500); await shot('pub-3');
};

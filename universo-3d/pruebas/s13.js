// loading view when embedded: time to the first image and to the seven worlds, and what is on screen in between
module.exports = async ({ pg, shot, steps, st, open, log }) => {
  await open();
  const r = await pg.evaluate(async () => { const t = performance.now(), out = {}; const p = window.__open('verdalia'); while (!window.__u) await new Promise((r) => setTimeout(r, 5)); await window.__u.ready; out.ready = Math.round(performance.now() - t); await p; return out; });
  await pg.waitForTimeout(250); await shot('carga-1');
  const lab = () => pg.evaluate(() => { const q = (k) => document.querySelector(`[data-k=${k}]`); return { clase: document.querySelector('.uv-root').className, k: q('warpK').textContent, d: q('warpTo').textContent, s: q('warpS').textContent, barra: q('lbar').style.width, on: q('warp').className, rumbo: getComputedStyle(q('route')).visibility, luces: (() => { let n = 0; window.__u.scene.traverseVisible((o) => { if (o.isPointLight) n++; }); return n; })() }; });
  log(JSON.stringify(await lab())); await pg.waitForTimeout(700); log(JSON.stringify(await lab())); await shot('carga-2');
  const t = Date.now(); await pg.evaluate(() => window.__u.complete); log('ready', r.ready, 'ms · completo +', Date.now() - t, 'ms'); await pg.waitForTimeout(600); log(JSON.stringify(await lab()), JSON.stringify((await st()).travel));
  // leave while loading: nothing may blow up afterwards
  await pg.evaluate(() => window.__close()); await pg.evaluate(async () => { await window.__open('izaro'); window.__close(); }); await pg.waitForTimeout(1500); log('salir a media carga: DOM limpio', await pg.evaluate(() => !document.querySelector('.uv-root') && !document.querySelector('canvas')));
};

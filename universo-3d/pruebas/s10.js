module.exports = async ({ pg, shot, steps, st, open, log }) => {
  const ok = (n, c, x = '') => log((c ? 'ok    ' : 'FALLO ') + n + (x !== '' ? ' · ' + x : ''));
  await pg.goto('http://localhost:8765/skytest.html', { waitUntil: 'load' }); await pg.waitForTimeout(6000); await shot('skybox-host'); await pg.evaluate(() => __dispose());
  await open(); // embed.html
  for (let i = 0; i < 3; i++) {
    await pg.evaluate(async (i) => { await window.__open(i === 1 ? 'gelida' : null); await window.__u.complete; }, i); await pg.waitForTimeout(700);
    const s = await st(); ok('abrir ' + i, i === 1 ? s.travel?.i === 3 : s.travel?.i === 0, JSON.stringify(s.travel)); await pg.keyboard.press('Escape'); ok('Esc avisa a la nave', (await pg.evaluate(() => window.__exits)) === i + 1);
    const c = await pg.evaluate(() => { const c = document.querySelector('canvas'); return [c.clientWidth, c.width, c.height]; }); await pg.waitForTimeout(500); const c2 = await pg.evaluate(() => { const c = document.querySelector('canvas'); return [c.clientWidth, c.width, c.height]; });
    ok('el lienzo sin CSS no crece', c[0] === c2[0], c + ' → ' + c2);
    await pg.evaluate(() => window.__close()); ok('cerrar limpia el DOM', await pg.evaluate(() => !document.querySelector('.uv-root') && !document.querySelector('canvas')));
  }
  await pg.evaluate(async () => { await window.__open('thalassa'); await window.__u.complete; }); await pg.evaluate(async () => { __u.renderer.setAnimationLoop(null); await __u.goToPlanet('thalassa', { instant: true }); }); await steps(10, 1 / 30, true);
  const lum = () => pg.evaluate(() => { __u._step(1 / 60, true); const g = __u.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, p = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, p); let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] + p[i + 1] + p[i + 2]; return +(s / (w * h * 3)).toFixed(2); });
  const a = await lum(); await pg.evaluate(async () => { const e = __u.renderer.getContext().getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise((r) => setTimeout(r, 300)); e.restoreContext(); await new Promise((r) => setTimeout(r, 600)); });
  const b = await lum(); ok('se recupera si la gráfica pierde el contexto', Math.abs(a - b) < a * 0.1, a + ' → ' + b); await pg.waitForTimeout(300); await shot('contexto');
};

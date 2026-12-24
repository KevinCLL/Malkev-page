// layouts of the HUD in page and embed mode at several sizes: overlap report + pictures
module.exports = async ({ pg, shot, steps, st, open, log, args }) => {
  const embed = args[5] === 'embed.html', sizes = (args[6] || '1440x900,1100x700,844x390,390x844,360x640').split(','), id = args[7] || 'brasa';
  await open(); if (embed) { await pg.evaluate(async () => { await window.__open(); await window.__u.complete; }); } else { await pg.evaluate(() => window.__u.complete); }
  await pg.evaluate(() => window.__u.renderer.setAnimationLoop(null)); await pg.evaluate((id) => window.__u.goToPlanet(id, { instant: true }), id); await pg.waitForTimeout(1400);
  for (const s of sizes) {
    const [w, h] = s.split('x').map(Number); await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(250); await pg.evaluate(() => { const u = window.__u; u.stop(); u.start(); u.renderer.setAnimationLoop(null); });   // the size is seen to at the start of a frame, and here there are none
    await steps(60, 1 / 30, true); await pg.waitForTimeout(900); await steps(1, 1 / 60, true);
    const r = await pg.evaluate(() => { const q = (k) => { const e = document.querySelector(`[data-k=${k}]`); if (!e) return null; const cs = getComputedStyle(e), b = e.getBoundingClientRect(); return cs.display === 'none' || cs.visibility === 'hidden' || !b.width ? null : [b.left, b.top, b.right, b.bottom].map(Math.round); };
      const o = { card: q('card'), dock: q('dock'), hint: q('hint'), route: q('route'), brand: q('coords') }; const hit = []; const ks = Object.keys(o).filter((k) => o[k]);
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const a = o[ks[i]], b = o[ks[j]]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) hit.push(ks[i] + '×' + ks[j]); }
      for (const k of ks) { const a = o[k]; if (a[0] < 0 || a[1] < 0 || a[2] > innerWidth || a[3] > innerHeight) hit.push(k + ' fuera'); }
      const btns = [...document.querySelectorAll('.uv-dock button')].filter((b) => b.offsetWidth).map((b) => b.offsetWidth + 'x' + b.offsetHeight); const c = document.querySelector('canvas');
      return { cls: document.querySelector('.uv-root').className, ...o, hit, btns: [...new Set(btns)].join(' '), canvas: [c.clientWidth, c.clientHeight, c.width, c.height].join(',') }; });
    log(s, JSON.stringify(r)); await shot((embed ? 'emb-' : 'pag-') + s);
  }
};

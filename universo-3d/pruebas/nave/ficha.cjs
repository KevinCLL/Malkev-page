// guion de humo/visita.cjs: con el móvil tumbado, ¿caben los botones de bajar en la ficha plegada de cada mundo? TAM="[[ancho,alto],…]" cambia las medidas
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const q = (f, a) => page.evaluate(f, a), css = process.env.CSS || '';
  if (css) await page.addStyleTag({ content: css });
  await q(() => { window.Malkevnia.openUniverse('verdalia'); }); for (let i = 0; i < 900; i++) { await pasos(1); await espera(30); if (await q(() => !!window.Malkevnia?.modos?.instancia?.isRunning?.())) break; }
  await q(() => { window.__u = window.Malkevnia.modos.instancia; }); for (let i = 0; i < 900 && (await q(() => __u._state().travel == null)); i++) { await pasos(1); await espera(30); }
  const llegar = async () => { for (let i = 0; i < 200; i++) { await q(() => { for (let j = 0; j < 6; j++) __u._step(1 / 30); }); if (await q(() => __u._state().travel == null)) break; } await pasos(2); await espera(250); };
  await llegar(); for (let i = 0; i < 1500 && !(await q(() => __u._state().done.length === 7)); i++) { await pasos(1); await espera(30); }
  for (let k = 0; k < 7; k++) {
    if (await q((k) => { if (__u._state().current === k) return false; __u.goToPlanet(k); return true; }, k)) await llegar();
    const l = [];
    for (const [w, h] of JSON.parse(process.env.TAM || '[[568,270],[640,320],[667,325],[800,280],[780,300],[750,340],[844,390],[915,412]]')) {
      await page.setViewportSize({ width: w, height: h }); await pasos(3); await espera(60);
      l.push(await q(() => { const f = document.querySelector('.uv-card'), F = f.getBoundingClientRect(), b = [...f.querySelectorAll('button:not(.uv-more)')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()); return `${innerWidth}×${innerHeight} ficha ${Math.round(F.height)}/${f.scrollHeight}${b.length ? ' botones ' + b.filter((x) => x.bottom <= F.bottom - 4 && x.top >= F.top).length + '/' + b.length : ''}`; }));
      if (process.env.FOTOS && k === +process.env.FOTOS) await foto(`ficha-${process.env.ET || "x"}-${w}x${h}`);
    }
    console.log(seg(), await q(() => document.querySelector('.uv-card h1').textContent), '·', l.join(' · '));
  }
};

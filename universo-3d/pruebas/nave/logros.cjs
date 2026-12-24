// guion de humo/visita.cjs (con --nombre x): a la hora del reloj, ¿cuánto rato tapan los avisos de logros la ficha del mundo o sus botones? Tres saltos seguidos, como quien pulsa «Siguiente» al rato
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const q = (f, a) => page.evaluate(f, a), n = (process.argv[process.argv.indexOf('--nombre') + 1] || 'x');
  await q(() => { window.Malkevnia.openUniverse('verdalia'); }); for (let i = 0; i < 900; i++) { await pasos(1); await espera(30); if (await q(() => !!window.Malkevnia?.modos?.instancia?.isRunning?.())) break; }
  await q(() => { window.__u = window.Malkevnia.modos.instancia; }); for (let i = 0; i < 900 && (await q(() => __u._state().travel == null)); i++) { await pasos(1); await espera(30); }
  const corre = (s) => q(async (s) => {
    const caja = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, ve = (e) => e.getClientRects().length && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    const pisa = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const t0 = performance.now(); let ant = t0, ficha = 0, botones = 0, volver = 0, ruta = 0, cuantos = new Map(), donde = new Set();
    while (performance.now() - t0 < s * 1000) {
      await new Promise((r) => setTimeout(r, 100)); const t = performance.now(); let d = (t - ant) / 1000; ant = t; const dt = d;
      while (d > 1e-4) { const p = Math.min(d, 1 / 30); __u._step(p); d -= p; }
      const av = [...document.querySelectorAll('.lg-avisos > *')].filter(ve), f = document.querySelector('.uv-card'), F = ve(f) && !f.classList.contains('uv-hide') ? caja(f) : null;
      for (const a of av) { const c = caja(a), k = a.textContent.slice(0, 60); cuantos.set(k, (cuantos.get(k) || 0) + dt); donde.add(`${Math.round(c.l)},${Math.round(c.t)} ${Math.round(c.w)}×${Math.round(c.h)}`); }
      const A = av.map(caja);
      if (F && A.some((a) => pisa(a, F))) { ficha += dt; if (!window.__visto) window.__visto = { t: ((t - t0) / 1000).toFixed(1) }; }
      const B = F ? [...f.querySelectorAll('button')].filter(ve).map(caja) : []; if (A.some((a) => B.some((b) => pisa(a, b)))) botones += dt;
      const V = document.querySelector('.mk-volver'), R = document.querySelector('.uv-route'); if (V && ve(V) && A.some((a) => pisa(a, caja(V)))) { volver += dt; const c = caja(V); (window.__v ||= []).push([((t - t0) / 1000).toFixed(1), A.map((a) => [a.l, a.t, a.r, a.b].map(Math.round).join()).join(' / '), 'volver ' + [c.l, c.t, c.r, c.b].map(Math.round).join()].join(' · ')); } if (R && ve(R) && A.some((a) => pisa(a, caja(R)))) ruta += dt;
    }
    const r1 = (x) => +x.toFixed(1); return { mundo: document.querySelector('.uv-card h1').textContent, ficha: r1(ficha), botones: r1(botones), volver: r1(volver), ruta: r1(ruta), avisos: [...cuantos].map(([k, v]) => k + ' ' + v.toFixed(1) + ' s'), donde: [...donde].slice(0, 8), primera: window.__visto, detalle: (window.__v || []).splice(0), viaje: __u._state().travel };
  }, s);
  for (let k = 0; k < +(process.env.VECES || 3); k++) { if (k) await q(() => { window.__visto = null; __u.next ? __u.next() : __u.goToPlanet((__u._state().current + 1) % 7); }); const r = await corre(15); console.log(seg(), n, JSON.stringify(r)); if (r.ficha) { await pasos(1); await foto('logros-' + n + '-' + k); } }
};

// En el móvil: el botón Usar abre la válvula, el panel cabe, se gira manteniendo el dedo y no se pulsa nada por accidente.
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const PI = Math.PI, J = f => page.evaluate(f), n = process.env.NOMBRE || 'movil';
  const est = () => J(() => { const M = window.Malkevnia, r = M.reactor; return { modo: r.modo, modal: M.modal, v: +r.state.valvulas.refrigerante.toFixed(3) }; });
  await page.evaluate(([x, z, yaw, p]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = p; }, [8.05, 9.45, PI - 0.68, -0.2]); await pasos(30); await foto(n + '-refrigerante');
  const botones = () => J(() => [...document.querySelectorAll('button,[role=button],.cm-btn')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(b).visibility !== 'hidden' && b.offsetParent; }).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim().slice(0, 24) || b.getAttribute('aria-label') || b.dataset.id, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }));
  console.log('botones:', JSON.stringify(await botones()));
  const usar = (await botones()).find(b => /usar|act/i.test(b[0])); console.log('usar:', usar);
  if (usar) { await page.touchscreen.tap(usar[1] + usar[3] / 2, usar[2] + usar[4] / 2); await espera(200); await pasos(8); }
  console.log(seg(), 'tras Usar', JSON.stringify(await est())); await foto(n + '-valvula');
  const caja = () => J(() => { const m = document.querySelector('.smq-modo'); if (!m) return null; const r = m.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, desborda: m.scrollWidth > m.clientWidth + 1 || r.right > innerWidth || r.bottom > innerHeight || r.x < 0 || r.y < 0, botones: [...m.querySelectorAll('button')].map(b => { const q = b.getBoundingClientRect(); return [b.textContent.trim(), Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)]; }) }; });
  const c = await caja(); console.log('panel:', JSON.stringify(c));
  if (c) {
    const abrir = c.botones.find(b => /Abrir/.test(b[0])), cdp = await page.context().newCDPSession(page), p = { x: abrir[1] + abrir[3] / 2, y: abrir[2] + abrir[4] / 2 };
    const v0 = (await est()).v; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] }); await pasos(12); const v1 = (await est()).v; await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pasos(3); const v2 = (await est()).v; await pasos(5); const v3 = (await est()).v;
    console.log(v1 > v0 && v3 === v2 ? 'bien ' : 'MAL  ', 'mantener Abrir gira y al soltar para', v0, v1, v2, v3);
    const soltar = c.botones.find(b => /Soltar/.test(b[0])); await page.touchscreen.tap(soltar[1] + soltar[3] / 2, soltar[2] + soltar[4] / 2); await pasos(4); const e = await est(); console.log(!e.modo && !e.modal ? 'bien ' : 'MAL  ', 'Soltar cierra', JSON.stringify(e));
  }
  // calibración
  await J(() => window.Malkevnia.reactor.forzarAveria('contencion')); await page.evaluate(([x, z, yaw, p]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = p; }, [8.15, 14.65, 0.68, -0.12]); await pasos(10);
  const u2 = (await botones()).find(b => /usar|act/i.test(b[0])); if (u2) { await page.touchscreen.tap(u2[1] + u2[3] / 2, u2[2] + u2[4] / 2); await espera(200); await pasos(6); }
  console.log(seg(), 'calibración', JSON.stringify(await est()), JSON.stringify(await caja())); await foto(n + '-calibrar');
};

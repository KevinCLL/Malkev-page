// El menú de pausa: tal como se abre, con cada bloque de ajustes desplegado, y entero (ventana alta).
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  const suf = movil ? '-movil' : ''; let mal = 0; const di = (b, q, x = '') => { if (!b) mal++; console.log(b ? 'ok   ' : 'FALLO', q, x); };
  await pasos(2); const v = page.viewportSize(); await page.evaluate(() => window.Malkevnia.pausa.abrir()); await espera(500);
  await foto('pausa' + suf);
  const info = () => page.evaluate(() => { const p = document.getElementById('pause'), c = p.querySelector('.card'), r = c.getBoundingClientRect(); return { alto: p.scrollHeight, ventana: innerHeight, ancho: Math.round(r.width), desborde: p.scrollWidth - innerWidth, bloques: [...document.querySelectorAll('#pause details.mk-sec')].map(d => d.querySelector('summary').textContent + (d.open ? '*' : '')), ir: [...document.querySelectorAll('#pause .mk-ir .btn')].map(b => b.textContent), sitio: document.querySelector('.mk-p-sitio')?.textContent }; });
  const a = await info(); console.log('     ', JSON.stringify(a)); di(a.desborde <= 0, 'no se sale por los lados', a.desborde);
  const n = a.bloques.length;
  for (let i = 0; i < n; i++) {
    const t = await page.evaluate(i => { const d = document.querySelectorAll('#pause details.mk-sec')[i]; if (!d.open) d.querySelector('summary').click(); return d.querySelector('summary').textContent; }, i); await espera(150);
    const abiertos = await page.evaluate(() => document.querySelectorAll('#pause details.mk-sec[open]').length); if (abiertos !== 1) di(false, 'un solo bloque abierto', `${t}: ${abiertos}`);
    const alto = await page.evaluate(() => document.getElementById('pause').scrollHeight); await page.setViewportSize({ width: v.width, height: Math.max(v.height, Math.min(1800, alto)) }); await espera(200);
    await foto(`pausa${suf}-${i + 1}`); await page.setViewportSize(v); await espera(80);
  }
  // Esc también continúa
  await espera(400); await page.keyboard.press('Escape'); await espera(300);
  di(await page.evaluate(() => document.getElementById('pause').hidden), 'Esc cierra la pausa');
  await page.evaluate(() => window.Malkevnia.pausa.abrir()); await espera(500);
  await page.evaluate(() => [...document.querySelectorAll('#pause .mk-ir .btn')].find(b => /plano/i.test(b.textContent)).click()); await espera(500);
  di(await page.evaluate(() => document.getElementById('pause').hidden && !!document.querySelector('.mn-overlay')), '«Plano de la nave» cierra la pausa y abre el plano');
  await foto('pausa-plano' + suf); await page.keyboard.press('Escape'); await espera(700);
  di(await page.evaluate(() => window.Malkevnia.audio.volumen('musica', .3) === .3 && JSON.parse(localStorage.getItem('malkevnia.volumen')).musica === .3), 'el volumen se guarda');
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

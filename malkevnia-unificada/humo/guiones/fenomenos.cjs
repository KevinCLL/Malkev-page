// Clima espacial: abre el vuelo libre (o MODO=universo), lanza un fenómeno y mira que se enganche y se suelte al volver.
// TIPOS=asteroides,nebulosa
module.exports = async ({ page, foto, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), modo = process.env.MODO || 'vuelo';
  await pasos(2);
  await ev(m => { const M = window.Malkevnia; if (m === 'universo') M.openUniverse(); else (window.__nave?.interact || M.interact || []).find(i => /vuelo libre/i.test(typeof i.label === 'string' ? i.label : ''))?.run(); }, modo);
  for (let i = 0; i < 200 && !(await ev(() => !!window.Malkevnia.fenomenos?.actual)); i++) { await pasos(1); await espera(100); }
  di(await ev(() => !!window.Malkevnia.fenomenos?.actual), `los fenómenos se enganchan al modo ${modo}`, JSON.stringify(await ev(() => ({ modo: window.Malkevnia.modos.actual, tipos: window.Malkevnia.fenomenos?.tipos?.map(t => t.id) }))));
  await pasos(4); await foto(`fen-${modo}-0`);
  for (const t of (process.env.TIPOS || 'asteroides').split(',')) {
    await ev(t => { const f = window.Malkevnia.fenomenos; f.clima(false); window.__h = f.spawn(t, { intensidad: .9, aviso: .3 }); }, t);
    const listo = await Promise.race([ev(() => Promise.resolve(window.__h?.listo).then(() => window.__h?.vivo ?? null)), (async () => { for (let i = 0; i < 60; i++) { await pasos(1).catch(() => {}); await espera(100); } return 'tiempo'; })()]);
    for (let i = 0; i < 12; i++) { await pasos(1); await espera(120); }
    console.log('     ', t, 'vivo:', listo, JSON.stringify(await ev(() => ({ estado: window.__h?.estado, sacudida: window.Malkevnia.fenomenos.actual?.sacudida }))).slice(0, 200)); await foto(`fen-${modo}-${t}`);
    await ev(() => window.Malkevnia.fenomenos.actual?.terminarTodos?.(true)); await pasos(2);
  }
  await page.keyboard.press('Escape'); for (let i = 0; i < 80 && await ev(() => window.Malkevnia.modos.actual !== 'nave'); i++) { await pasos(1); await espera(100); }
  if (await ev(() => window.Malkevnia.modos.actual !== 'nave')) { await ev(() => [...document.querySelectorAll('button')].find(b => b.offsetParent && /volver/i.test(b.textContent))?.click()); for (let i = 0; i < 80 && await ev(() => window.Malkevnia.modos.actual !== 'nave'); i++) { await pasos(1); await espera(100); } }
  di(await ev(() => window.Malkevnia.modos.actual === 'nave' && !window.Malkevnia.fenomenos.actual), 'al volver a la nave se sueltan');
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

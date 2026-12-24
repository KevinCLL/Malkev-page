// Baja a los museos de la lanzadera uno detrás de otro, hace una foto en cada uno, vuelve a la nave y mira que no quede nada.
//   IDS=thalassa,lumen   elige; sin nada, los siete.
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), suf = movil ? '-movil' : '';
  const estado = () => ev(() => { const M = window.Malkevnia, i = M.renderer.info; return { modo: M.modos.actual, surf: !!document.getElementById('surf'), lienzos: document.querySelectorAll('canvas').length, geo: i.memory.geometries, tex: i.memory.textures }; });
  const todos = await ev(() => window.Malkevnia.modules.lanzadera.planetas.map(p => p.id)); console.log('museos', todos.join(', '));
  for (const id of process.env.IDS ? process.env.IDS.split(',') : todos) {
    const antes = await estado(), t0 = Date.now(); let dentro = false;
    await ev(id => { window.__tierra = null; window.Malkevnia.bus.once('land', d => { window.__tierra = d; }); window.Malkevnia.modules.lanzadera.descend(id); }, id);
    for (let i = 0; i < 300 && Date.now() - t0 < 60000; i++) { await pasos(1); await espera(100); if (await ev(() => !!window.__tierra)) { dentro = true; break; } }
    for (let k = 0; k < 5; k++) { await pasos(1); await espera(80); }
    di(dentro, `museo de ${id}`, `${((Date.now() - t0) / 1000).toFixed(1)} s ` + JSON.stringify(await ev(() => ({ tierra: window.__tierra, rotulo: (document.getElementById('surf')?.innerText || '').replace(/\s+/g, ' ').slice(0, 220) }))));
    await foto(`museo-${id}${suf}`);
    const t1 = Date.now(); await ev(() => (document.querySelector('#surf .s-back') || {}).click?.()); let fuera = false;
    for (let i = 0; i < 200 && Date.now() - t1 < 30000; i++) { await pasos(1); await espera(90); if ((await estado()).modo === 'nave') { fuera = true; break; } }
    await pasos(2); await espera(500); const d = await estado(); di(fuera && !d.surf, `vuelta de ${id}`, JSON.stringify({ antes, d }));
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

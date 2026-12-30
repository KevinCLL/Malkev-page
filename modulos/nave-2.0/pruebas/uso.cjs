// uso.cjs · Un rato largo de uso normal y con sonido, a su ritmo: la nave y sus viajes, uno tras otro, sin tocar la historia. Dice cuántos sonidos tiemblan en cada sitio y si la página sigue abierta. Vale también para la 1.9.9.
//   MIN=12 RATO=40 node humo/visita.cjs URL --preset bajo --ancho 640 --alto 360 --antes $P/antes-cuenta.js --guion $P/uso.cjs      (VIAJES=nave,superficie,paseo… · en Safari, con otro-navegador.cjs)
const VIAJES = (process.env.VIAJES || 'nave,superficie,paseo,universo,superficie,vuelo,sistema,superficie,orbitas,atlas').split(',');
module.exports = async ({ page, seg }) => {
  const MIN = +process.env.MIN || 12, RATO = +process.env.RATO || 40, D = ms => new Promise(r => setTimeout(r, ms)), T0 = Date.now(), ya = () => (Date.now() - T0) / 1000, total = {}; let cerrada = 0, n = 0, donde = '';
  page.on('crash', () => { cerrada ||= ya(); });
  const ev = (f, a) => Promise.race([page.evaluate(f, a), D(60000).then(() => { throw new Error('no contesta en un minuto'); })]).catch(e => { if (/crash|closed/i.test(e.message)) cerrada ||= ya(); else console.log('   ', donde, e.message.slice(0, 160)); return null; });
  await ev(() => window.__libre(true)); await D(3000);
  while (!cerrada && ya() < MIN * 60) {
    const modo = donde = VIAJES[n++ % VIAJES.length], a = await ev(() => window.__temblores);
    if (modo !== 'nave') { await ev(m => { const M = window.Malkevnia; if (m === 'universo') M.openUniverse(); else if (m === 'vuelo') M.ir('vuelo'); else M.bus.emit('destino', { modo: m, id: null }); }, modo); for (let i = 0; i < 90 && !cerrada && !await ev(m => window.Malkevnia.modos.actual === m, modo); i++) await D(1000); }
    for (let i = 0; i < RATO && !cerrada; i++) await D(1000);
    const b = await ev(() => [window.__temblores, window.Malkevnia.modos.actual, window.Malkevnia.audio.context()?.state]); if (!b) continue; (total[modo] ||= []).push(b[0] - a); console.log(seg(), modo, `(${b[1]}, ${b[2]})`, 'sonidos que tiemblan:', b[0] - a);
    if (modo !== 'nave') { await ev(() => { const M = window.Malkevnia; if (M.modos.salir) M.modos.salir(); else [...document.querySelectorAll('#uniWrap [data-a="exit"], #uniWrap [data-k="exit"], .mk-volver')].find(b => b.getClientRects().length)?.click(); }); for (let i = 0; i < 60 && !cerrada && !await ev(() => window.Malkevnia.modos.actual === 'nave'); i++) await D(500); await D(1500); }
  }
  console.log(cerrada ? `LA PÁGINA SE HA CERRADO SOLA a los ${cerrada.toFixed(0)} s, en ${donde}` : `sigue abierta a los ${(ya() / 60).toFixed(1)} min`, JSON.stringify(total)); console.log(cerrada ? 'FALLOS: 1' : 'TODO BIEN'); if (cerrada) process.exit(1); await ev(() => window.__libre(false));
};

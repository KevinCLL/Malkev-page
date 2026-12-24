// Una partida de verdad: sentarse en una máquina desde otra sala, empezar, jugar unos segundos y levantarse.
// MAQUINA=kallax (cinturon, kallax, flipper, pulsar, carrera, atraque)
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), id = process.env.MAQUINA || 'kallax';
  await pasos(2);
  await ev(id => { window.Malkevnia.extensiones.recreativas.jugar(id); }, id);
  for (let i = 0; i < 40 && !(await ev(() => window.Malkevnia.player.seated)); i++) { await pasos(1); await espera(60); }
  for (let i = 0; i < 24; i++) { await pasos(1); await espera(50); }
  di(await ev(() => window.Malkevnia.player.seated && window.Malkevnia.modal), 'sentado en la máquina', id);
  await foto(`rec-${id}-1`);
  const estado = () => ev(id => { const r = window.Malkevnia.extensiones.recreativas, m = r.sala?.maquinas?.find(m => m.id === id), j = m?.juego; return { sentado: !!window.Malkevnia.player.seated, estado: j?.estado ?? j?.getState?.() ?? null, puntos: j?.puntos ?? null }; }, id);
  if (movil) {
    const botones = await ev(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getClientRects().length).map(b => (b.getAttribute('aria-label') || b.textContent).trim()).slice(0, 12));
    console.log('     botones a la vista:', JSON.stringify(botones));
    const start = await page.$('button:has-text("START"), [aria-label="START"], [aria-label*="Start" i]'); di(!!start, 'el mando táctil tiene START'); if (start) await start.tap();
  } else await page.keyboard.press('Enter');
  for (let i = 0; i < 10; i++) { await pasos(1); await espera(60); }
  if (!movil) { await page.keyboard.press('Enter'); await pasos(4); await page.keyboard.down('ArrowRight'); await pasos(5); await page.keyboard.up('ArrowRight'); await page.keyboard.press('Space'); }
  for (let i = 0; i < 10; i++) { await pasos(1); await espera(60); }
  console.log('     estado', JSON.stringify(await estado())); await foto(`rec-${id}-2`);
  if (movil) { const s = await page.$('button:has-text("Salir"), [aria-label*="Salir" i], [aria-label*="evantar" i]'); di(!!s, 'el mando táctil tiene Salir'); if (s) await s.tap(); } else await page.keyboard.press('Escape');
  for (let i = 0; i < 30 && await ev(() => window.Malkevnia.player.seated); i++) { await pasos(1); await espera(60); }
  di(await ev(() => !window.Malkevnia.player.seated && document.getElementById('pause').hidden && window.Malkevnia.lastRoom?.id !== null), 'Esc o Salir te levanta y no abre la pausa');
  await espera(400); await pasos(3); di(await ev(() => !window.Malkevnia.modal), 'la nave queda libre'); await foto(`rec-${id}-3`);
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

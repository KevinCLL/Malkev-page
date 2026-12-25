// Camarote: entrar, usar la litera, soñar, despertar y levantarse; nada queda suspendido al acabar.
module.exports = async ({ page, foto, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => window.Malkevnia.irASala('camarote')); await espera(700); await pasos(4); await foto('camarote');
  const c = () => ev(() => { const M = window.Malkevnia, c = M.extensiones?.camarote?.camarote; return { montado: c?.montado, modo: c?.modo, ocupado: c?.ocupado, durmiendo: c?.durmiendo, sentado: !!M.player.seated, modal: M.modal, sala: M.lastRoom?.id }; });
  di((await c()).montado, 'el camarote nuevo está puesto', JSON.stringify(await c()));
  await ev(() => { window.__sueno = []; window.Malkevnia.bus.on('sleep', d => window.__sueno.push(d.phase)); window.Malkevnia.extensiones.camarote.dormir('thalassa'); });
  const hasta = async (f, n = 160) => { for (let i = 0; i < n; i++) { if (await ev(f)) return true; await pasos(1); await espera(60); } return false; };
  di(await hasta(() => window.__sueno.includes('dream'), 420), 'se duerme y empieza el sueño'); for (let i = 0; i < 12; i++) { await pasos(1); await espera(60); } if (!process.env.SIN_FOTOS) await foto('camarote-sueno');
  await ev(() => window.Malkevnia.extensiones.camarote.camarote.despertar());
  di(await hasta(() => window.__sueno.includes('wake')), 'despierta', JSON.stringify(await ev(() => window.__sueno))); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'tumbado');   // abre los ojos despacio: hasta entonces no se levanta
  await ev(() => window.Malkevnia.extensiones.camarote.camarote.levantarse());
  di(await hasta(() => !window.Malkevnia.extensiones.camarote.camarote.ocupado), 'se levanta'); await pasos(4);
  const f = await c(); di(!f.sentado && !f.modal, 'la nave recupera los mandos', JSON.stringify(f)); await foto('camarote-despues');
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

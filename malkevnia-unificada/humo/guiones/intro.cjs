// Cinemática de arranque dentro de la nave: sale al embarcar, se ve, se salta y se aterriza en el puente.
//   node humo/visita.cjs <url> --con-intro --guion humo/guiones/intro.cjs      ESPERAR=<segundos de película antes de saltar>
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), suf = movil ? '-movil' : '';
  const est = () => ev(() => ({ modo: window.Malkevnia.modos.actual, enCurso: window.Malkevnia.extensiones?.intro?.enCurso, marco: !!document.querySelector('#mk-intro'), ve: document.querySelector('#mk-intro')?.className, telon: document.documentElement.className, inicio: document.getElementById('start').hidden }));
  for (let i = 0; i < 120; i++) { if ((await est()).ve === 'mk-ve') break; await pasos(1); await espera(120); }
  const a = await est(); di(a.modo === 'intro' && a.ve === 'mk-ve', 'la cinemática tapa el puente al embarcar', JSON.stringify(a));
  const total = +(process.env.ESPERAR || 6); for (let i = 0; i < total * 4; i++) { await pasos(1); await espera(250); }
  await foto('intro' + suf);
  console.log('     textos:', JSON.stringify(await ev(() => (document.querySelector('#mk-intro')?.parentElement ? [...document.querySelectorAll('#mk-intro, #mk-intro ~ *')].map(n => n.innerText).join(' ').replace(/\s+/g, ' ').slice(0, 300) : ''))));
  await page.keyboard.press('Escape');
  for (let i = 0; i < 200; i++) { const e = await est(); if (e.modo === 'nave' && !e.enCurso && !e.marco) break; await pasos(1); await espera(80); }
  const b = await est(); di(b.modo === 'nave' && !b.enCurso && !b.marco, 'al saltarla se aterriza en el puente', JSON.stringify(b));
  await foto('intro-aterrizaje' + suf);
  for (let i = 0; i < 100; i++) { await pasos(1); await espera(40); }   // el descenso dura 3,4 s y cada paso cuenta 0,05 como mucho
  const p = await ev(() => { const p = window.Malkevnia.player; return { eye: p.eye, pitch: +p.pitch.toFixed(2), sala: window.Malkevnia.lastRoom?.id, modal: window.Malkevnia.modal, hud: getComputedStyle(document.querySelector('.hud')).opacity, visto: localStorage.getItem('malkevnia.intro.v1') }; });
  di(p.eye === undefined && !p.modal && p.hud === '1', 'cámara a la altura de los ojos, HUD a la vista y sin nada encima', JSON.stringify(p));
  await foto('intro-puente' + suf);
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

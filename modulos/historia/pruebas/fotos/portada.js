// entra
document.getElementById('entra').click(); await new Promise(r => setTimeout(r, 300)); const { crearRobot } = await import('/modulos/historia/pruebas/robot.js'); const R = window.R = crearRobot(window.H); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto', 30); await R.hasta(() => H.M.usables().some(u => u.id === 'lampara') && !H.M.hud.rumboE.hidden, 60, 1 / 20); await R.anda([[0.1, 1.5]], { cerca: 0.3 }); await R.usa('lampara'); await R.hasta(() => H.M.usables().some(u => u.id === 'radio') && H.P.d.prologo >= 1, 60, 1 / 20); return [R.t, R.dicho.length, R.paso()];
---
// oye
await R.anda([[0.62, 1.2], [0.75, 0.2], [0.35, -0.75]], { cerca: 0.25 }).catch(e => { throw e; }); await R.usa('radio'); await R.corre(1); await R.sintoniza(0.42); await R.hasta(() => H.donde === 'viaje' && H.C?.cosas?.mundo, 90, 1 / 20); await R.corre(4); H.M.hud.sueltoE.click(); await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 40); await R.corre(2); return [R.paso(), R.dicho.slice(-8), Object.keys(localStorage)];
---
// pausa
R.pulsa('Escape'); await R.corre(0.2); return [H.M.enPausa, [...document.querySelectorAll('.hs-pausa button')].map(b => b.textContent)];
---
// portada
[...document.querySelectorAll('.hs-pausa button')].find(b => /Volver a la nave/.test(b.textContent)).click(); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto' && H.M.sitio?.ficha.id === 'cuarto', 30); await R.corre(2); R.pulsa('Escape'); await R.corre(0.2); [...document.querySelectorAll('.hs-pausa button')].find(b => /portada/.test(b.textContent)).click(); await new Promise(r => setTimeout(r, 1000)); return [document.getElementById('portada').hidden, document.getElementById('van').textContent, document.getElementById('entra').textContent];

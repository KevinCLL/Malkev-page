// El menú de pausa entero, con todas las secciones que añaden los módulos (ventana alta para verlo de una vez).
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  await pasos(2); const v = page.viewportSize(); await page.evaluate(() => window.Malkevnia.pausa.abrir()); await espera(400);
  await foto('pausa-normal' + (movil ? '-movil' : ''));
  const alto = await page.evaluate(() => { const c = document.querySelector('#pause .card'); return { card: c.scrollHeight, secciones: [...document.querySelectorAll('#pause .mk-sec h3, #pause .mk-sec summary')].map(h => h.textContent.trim()), scroll: document.getElementById('pause').scrollHeight, ancho: c.getBoundingClientRect().width, desborde: document.getElementById('pause').scrollWidth - innerWidth }; });
  console.log('     pausa:', JSON.stringify(alto));
  await page.setViewportSize({ width: v.width, height: Math.min(4200, alto.scroll + 40) }); await espera(400);
  await foto('pausa-entera' + (movil ? '-movil' : ''));
};

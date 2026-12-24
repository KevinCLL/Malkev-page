// Biblioteca: apunta a un libro (asoma y el aviso dice su título), lo saca con E y lo devuelve.
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  await page.evaluate(() => { const M = window.Malkevnia, r = M.rooms.biblioteca; M.teleport(r.x0 + 1.5, r.cz - .3, Math.PI / 2); M.player.pitch = -.05; });
  for (let i = 0; i < 10; i++) { await pasos(2); await espera(60); }
  console.log('aviso:', await page.evaluate(() => document.getElementById('prompt')?.textContent)); await foto('estanteria' + (movil ? '-movil' : ''));
  if (movil) await page.evaluate(() => window.__nave.interact.find(i => /Sacar «/.test(i.label))?.run()); else await page.keyboard.press('KeyE');
  for (let i = 0; i < 16; i++) { await pasos(2); await espera(70); }
  await espera(1500); await pasos(3);
  console.log('ficha:', await page.evaluate(() => { const f = document.querySelector('.lib3d-ficha'); return f && !f.hidden ? f.innerText.replace(/\s+/g, ' ').slice(0, 220) : 'NO'; }));
  await foto('libro' + (movil ? '-movil' : ''));
  await page.keyboard.press('Escape'); for (let i = 0; i < 12; i++) { await pasos(2); await espera(60); }
  console.log('devuelto:', await page.evaluate(() => !!document.querySelector('.lib3d-ficha')?.hidden && document.getElementById('pause').hidden));
};

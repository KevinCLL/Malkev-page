// Universo → ficha del planeta → «Descender a …» → museo → vuelta a la nave.
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const ev = async n => page.evaluate(n => window.__ev.filter(e => e[0] === n).map(e => e[1]), n);
  const hasta = async (f, que, max = 60) => { for (let i = 0; i < max; i++) { if (await page.evaluate(f)) return true; await pasos(2); await espera(150); } console.log(seg(), 'NO llega:', que); return false; };
  await page.evaluate(() => window.Malkevnia.openUniverse('verdalia'));
  await hasta(() => window.Malkevnia.modos.instancia && window.Malkevnia.modos.actual === 'universo', 'universo listo');
  console.log(seg(), 'universo', await ev('mode'), await ev('modeready'));
  await page.evaluate(() => window.Malkevnia.modos.instancia.goToPlanet('verdalia', { instant: true }));
  await hasta(() => { const b = document.querySelector('.mk-descender'); return b && !b.hidden; }, 'botón Descender');
  await espera(900); await pasos(3); await foto('universo-verdalia');
  console.log(seg(), 'planet', await ev('planet'), await page.evaluate(() => document.querySelector('.mk-descender')?.textContent));
  await page.evaluate(() => document.querySelector('.mk-descender')?.click());
  await hasta(() => window.__ev.some(e => e[0] === 'land'), 'land');
  await espera(700); await pasos(4); await foto('museo-verdanza');
  console.log(seg(), 'land', await ev('land'), 'modo', await page.evaluate(() => [window.Malkevnia.modos.actual, window.Malkevnia.modos.id, !!window.Malkevnia.modos.instancia, !!document.getElementById('uniWrap')]));
  await page.keyboard.press('Escape');
  await hasta(() => window.Malkevnia.modos.actual === 'nave', 'vuelta a la nave');
  await espera(700); await pasos(4); await foto('vuelta');
  console.log(seg(), 'vuelta', await page.evaluate(() => [window.Malkevnia.modos.actual, !!document.getElementById('surf'), document.getElementById('roomName').textContent, window.Malkevnia.modal]));
};

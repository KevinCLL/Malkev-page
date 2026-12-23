// Enlace directo #sistema-<id>: rótulo en la pantalla de inicio y cartografía abierta al embarcar.
module.exports = async ({ page, foto, pasos, espera }) => {
  const hasta = async (f, max = 60) => { for (let i = 0; i < max; i++) { if (await page.evaluate(f)) return true; await pasos(2); await espera(150); } return false; };
  const ok = await hasta(() => window.Malkevnia.modos.actual === 'sistema' && window.Malkevnia.modos.instancia);
  console.log(ok ? 'ok   ' : 'FALLO', 'modo sistema abierto', JSON.stringify(await page.evaluate(() => ({ modo: window.Malkevnia.modos.actual, id: window.Malkevnia.modos.id }))));
  await espera(900); await pasos(4); await foto('sistema');
  await page.keyboard.press('Escape'); const v = await hasta(() => window.Malkevnia.modos.actual === 'nave');
  console.log(v ? 'ok   ' : 'FALLO', 'Esc vuelve a la nave'); await espera(700); await pasos(3); await foto('vuelta');
};

module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const r = await page.evaluate(() => { const M = window.Malkevnia; return { exoticos: !!M.exoticos, consola: M.exoticos?.consola && { x: M.exoticos.consola.x, z: M.exoticos.consola.z }, tipos: Object.keys(M.exoticos?.EXOTIC_TYPES || {}).length }; });
  console.log(seg(), JSON.stringify(r));
  if (r.consola) { await page.evaluate((c) => { const M = window.Malkevnia; M.teleport(c.x - 0.9, c.z, -Math.PI / 2); M.player.pitch = -0.12; }, r.consola); await pasos(4); await espera(200); await foto('consola'); console.log('prompt:', await page.evaluate(() => document.getElementById('prompt')?.textContent.trim())); }
  await page.evaluate(() => { window.__libre(true); window.Malkevnia.exoticos.abrir({ clave: 'geoda--b2' }); });
  await page.waitForFunction(() => window.Malkevnia.exoticos.visor?.fase === 'quieto', null, { timeout: 60000, polling: 200 });
  await espera(900); await foto('atlas');
  console.log(seg(), 'modo', await page.evaluate(() => window.Malkevnia.modos.actual), 'capas .mk-modo', await page.evaluate(() => document.querySelectorAll('.mk-modo').length));
  await page.keyboard.press('m'); await page.keyboard.press('g'); await espera(700); await foto('atlas-campo');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.Malkevnia.modos.actual === 'nave' && !window.Malkevnia.exoticos.abierto, null, { timeout: 60000, polling: 200 });
  await espera(1500); await foto('vuelta');
  console.log(seg(), 'de vuelta', await page.evaluate(() => ({ modo: window.Malkevnia.modos.actual, visores: document.querySelectorAll('.mx-visor').length })));
};

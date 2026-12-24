// Paseo espacial: sale por la esclusa, mira que el modo está vivo, que el resto de la nave se calla y que al volver no queda nada.
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const st = () => page.evaluate(() => ({ modo: Malkevnia.modos.actual, wrap: document.querySelectorAll('.mk-modo').length, lienzos: document.querySelectorAll('canvas').length, room: document.getElementById('roomName').textContent }));
  await page.evaluate(() => { const r = Malkevnia.layout.rooms.find(r => r.id === 'esclusa').spawn; Malkevnia.teleport(r.x, r.z, r.yaw); });
  await pasos(3); await foto('esclusa');
  const antes = await st(); console.log(seg(), 'antes', JSON.stringify(antes));
  await page.evaluate(() => { window.__p = Malkevnia.extensiones['paseo-espacial'].entrar(); window.__p?.then?.(() => { window.__fin = true; }, e => { window.__fin = String(e); }); });
  for (let i = 0; i < 80; i++) { await pasos(1); await espera(120); if (await page.evaluate(() => Malkevnia.modos.actual === 'paseo' && window.__ev.some(e => e[0] === 'modeready' && /paseo/.test(e[1])))) break; }
  await pasos(6); await foto('paseo-1'); console.log(seg(), 'fuera', JSON.stringify(await st()));
  const boton = page.getByText(/volver a la nave/i).first(); if (await boton.count()) await boton.click({ timeout: 5000 }).catch(e => console.log('sin botón', e.message.split('\n')[0])); else await page.keyboard.press('Escape');
  for (let i = 0; i < 60; i++) { await pasos(1); await espera(120); if (await page.evaluate(() => window.__fin && Malkevnia.modos.actual === 'nave')) break; }
  await pasos(3); await foto('paseo-vuelta'); const fin = await st(); console.log(seg(), 'vuelta', JSON.stringify(fin), await page.evaluate(() => String(window.__fin)));
  console.log(fin.modo === 'nave' && fin.wrap === 0 && fin.lienzos === antes.lienzos ? 'RESULTADO: todo bien' : 'RESULTADO: revisar');
};

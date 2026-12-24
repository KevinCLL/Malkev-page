// Vuelca window.Malkevnia.diagnostico tras pasar por unas salas: cuánto duró cada fase del arranque y qué tirones ha habido.   SALAS=…
module.exports = async ({ page, pasos, foto, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  for (const s of (process.env.SALAS || 'puente,pasillo,biblioteca,camarote').split(',')) { await page.evaluate(s => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === s).spawn; M.teleport(p.x, p.z, p.yaw); }, s); await pasos(8); await foto('d-' + s); }
  console.log(seg(), await page.evaluate(() => window.Malkevnia.diagnostico.resumen()));
  console.log('horno', JSON.stringify(await page.evaluate(() => window.MALKEVNIA_HORNO.piezas)), 'equipo', await page.evaluate(() => localStorage.getItem('malkevnia.equipo.v2')), 'reflejos', await page.evaluate(() => { const r = window.Malkevnia.extensiones.iluminacion.pipeline.motor.reflejos; return `${r.sondas.filter(s => s.lista).length} de ${r.sondas.length}, ${r.pendientes} por hacer`; }));
};

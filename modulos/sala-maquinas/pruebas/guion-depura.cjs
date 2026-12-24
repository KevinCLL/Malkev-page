// Arranca la nave, entra en la sala de máquinas y enseña lo que se dibuja y los errores de compilación
module.exports = async ({ page, pasos, seg, foto }) => {
  await page.evaluate(() => window.Malkevnia.preparada); console.log(seg(), 'preparada');
  await page.evaluate(() => { const M = window.Malkevnia; M.teleport(9.3, 12, Math.PI / 2); M.reactor?.saltar?.(4); });
  for (let i = 0; i < 3; i++) { await pasos(1); console.log(seg(), 'paso', i, await page.evaluate(() => { const M = window.Malkevnia; return [M.reactor?.group.children.map(c => c.visible).join(), M.renderer.info.render.triangles, M.renderer.info.render.calls, M.reactor?.detalle?.mallas.length].join(' '); })); }
  await foto('sala-luz');
};

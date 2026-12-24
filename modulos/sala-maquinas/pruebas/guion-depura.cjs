module.exports = async ({ page, pasos, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); console.log(seg(), 'preparada');
  await pasos(2); console.log(seg(), 'dos pasos');
  await page.evaluate(() => { const M = window.Malkevnia; M.teleport(14, 12, 0); }); for (let i = 0; i < 6; i++) { await pasos(1); console.log(seg(), 'paso', i, await page.evaluate(() => { const M = window.Malkevnia; return [M.reactor?.group.children.map(c => c.visible).join(), M.renderer.info.render.triangles, M.renderer.info.render.calls, M.reactor?.detalle?.mallas.length].join(' '); })); }
};

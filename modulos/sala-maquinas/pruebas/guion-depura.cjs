module.exports = async ({ page, pasos, foto, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  console.log(await page.evaluate(async () => { const M = window.Malkevnia; const v = []; const r = M.renderer, o = r.render; r.render = function (s, c) { v.push([s.type + ':' + s.name, r.getRenderTarget()?.texture?.name ?? null, s.children.length]); return o.call(r, s, c); }; M.teleport(9.3, 12, Math.PI / 2); await window.__pasos(3); r.render = o; return JSON.stringify({ claves: Object.keys(M), nivel: M.iluminacion?.pipeline?.nivel, rasgos: M.iluminacion?.pipeline?.rasgos, calidad: M.calidad?.(), dibujado: [r.domElement.width, r.domElement.height], v: v.slice(0, 60) }); }));
};

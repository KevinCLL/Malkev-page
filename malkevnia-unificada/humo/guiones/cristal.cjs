// El reflejo de la sala en las ventanas del puente, con distintas asperezas del vidrio.   ASPEREZAS=.06,.2,.35
module.exports = async ({ page, pasos, foto, seg }) => {
  await page.evaluate(() => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === 'puente').spawn; M.teleport(p.x, p.z, p.yaw); M.extensiones.iluminacion.pipeline.set({ carasPorFrame: 6 }); }); await pasos(3);
  for (let i = 0; i < 40 && await page.evaluate(() => window.Malkevnia.extensiones.iluminacion.pipeline.motor.reflejos.pendientes); i++) await pasos(1);   // hasta tener las fotos de los reflejos
  console.log(await page.evaluate(() => { const l = new Set(); window.Malkevnia.scene.traverse(o => { if (o.material?.userData?.ilumCristal && o.material.side === 2) l.add(o.material); }); window.__v = [...l]; return JSON.stringify(window.__v.map(m => [m.roughness, m.opacity])); }));
  for (const r of (process.env.ASPEREZAS || '.06,.2,.35').split(',')) { await page.evaluate(r => { for (const m of window.__v) m.roughness = r; }, +r); await pasos(2); await foto('cristal-' + r); }
};

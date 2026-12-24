// Fotograma completo (con la iluminación y el postproceso) en varias salas. SwiftShader: solo sirve para comparar.
module.exports = async ({ page, pasos, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  const salas = await page.evaluate(ids => window.Malkevnia.layout.rooms.filter(r => ids.includes(r.id)).map(r => [r.id, r.spawn]), (process.env.SALAS || 'maquinas,recreativa,biblioteca,puente').split(','));
  const out = [];
  for (const [id, sp] of salas) {
    await page.evaluate(([x, z, yaw]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = 0; }, [sp.x, sp.z, sp.yaw]); await pasos(3);
    const m = await page.evaluate(async () => { const M = window.Malkevnia, r = M.renderer, gl = r.getContext(), px = new Uint8Array(4), l = []; r.info.autoReset = false; r.info.reset(); for (let k = 0; k < 4; k++) { const t = performance.now(); await window.__pasos(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(Math.round(performance.now() - t)); } const i = [r.info.render.calls / 4, Math.round(r.info.render.triangles / 4000)]; r.info.autoReset = true; return [l.sort((a, b) => a - b).slice(0, 3).join('/'), ...i]; });
    out.push([id, ...m]); console.log(seg(), id, m.join(' · '));
  }
  console.log('sala · ms · llamadas · miles de triángulos\n' + out.map(o => o.join(' · ')).join('\n'));
};

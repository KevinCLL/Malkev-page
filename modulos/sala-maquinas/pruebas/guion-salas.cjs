// Tiempo de dibujo de cada sala de la nave (SwiftShader: solo sirve para comparar unas con otras).
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  const salas = await page.evaluate(() => window.Malkevnia.layout.rooms.map(r => [r.id, r.spawn]));
  const out = [];
  for (const [id, sp] of salas) {
    await page.evaluate(([x, z, yaw]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = 0; }, [sp.x, sp.z, sp.yaw]); await pasos(14);
    console.log(((Date.now() - (global.__t0 ||= Date.now())) / 1000).toFixed(1), id);
    out.push([id, ...await page.evaluate(async () => { const M = window.Malkevnia, { renderer: r, scene, camera } = M, gl = r.getContext(), px = new Uint8Array(4), l = []; r.info.autoReset = false; r.info.reset(); for (let k = 0; k < 4; k++) { const t = performance.now(); r.setRenderTarget(M.composer?.renderTarget1 || null); r.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); l.push(performance.now() - t); } r.setRenderTarget(null); const i = [r.info.render.calls / 4, Math.round(r.info.render.triangles / 4000)]; r.info.autoReset = true; return [Math.round(l.sort((a, b) => a - b)[1]), ...i]; })]);
  }
  console.log('sala · ms · llamadas · miles de triángulos\n' + out.map(o => o.join(' · ')).join('\n'));
};

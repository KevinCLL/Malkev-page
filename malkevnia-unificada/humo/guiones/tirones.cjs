// ¿Da tirones la nave al entrar por primera vez en una sala? Mide el primer fotograma de cada sala y los siguientes.
// Con `SIN_PREPARAR=1` no espera a M.preparada (sirve para comparar con lo que pasaba antes).
module.exports = async ({ page, pasos, espera }) => {
  if (!process.env.SIN_PREPARAR) console.log('preparada', JSON.stringify(await page.evaluate(() => window.Malkevnia.preparada ?? null)));
  const r = await page.evaluate(async () => {
    const M = window.Malkevnia, out = [], gl = M.renderer.getContext(), px = new Uint8Array(4);
    const cuadro = async () => { const t = performance.now(); await window.__pasos(1); gl.finish(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    for (let i = 0; i < 4; i++) await cuadro();
    for (const s of M.layout.rooms) {
      const p0 = M.renderer.info.programs.length, t0 = M.renderer.info.memory.textures;
      M.teleport(s.spawn.x, s.spawn.z, s.spawn.yaw); M.player.pitch = 0;
      const primero = await cuadro(), resto = []; for (let i = 0; i < 4; i++) resto.push(await cuadro());
      resto.sort((a, b) => a - b);
      const i = M.renderer.info, au = i.autoReset; i.autoReset = false; i.reset(); await window.__pasos(1); i.autoReset = au;
      out.push([s.id.padEnd(11), 'primero ' + primero.toFixed(0).padStart(6) + ' ms', 'normal ' + resto[1].toFixed(0).padStart(5) + ' ms', 'shaders nuevos ' + (M.renderer.info.programs.length - p0), 'texturas nuevas ' + (M.renderer.info.memory.textures - t0), 'llamadas ' + i.render.calls, 'triángulos ' + i.render.triangles, 'salas ' + (M.visibilidad?.visibles.length ?? '—')].join('  '));
    }
    return out;
  });
  console.log(r.join('\n'));
  console.log('reparto', JSON.stringify(await page.evaluate(() => { const v = window.Malkevnia.visibilidad; return v ? { fiable: v.fiable, puertas: v.puertas, ...v.resumen() } : null; })));
};

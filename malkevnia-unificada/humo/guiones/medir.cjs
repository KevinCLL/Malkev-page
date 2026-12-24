// Cuánto cuesta un fotograma en cada sala, con la iluminación nueva y sin ella. El navegador de pruebas dibuja por
// software, así que los milisegundos solo sirven para comparar entre sí. SALAS=puente,cine · SIN=1 mide también sin
// iluminación · N=4 fotogramas por medida.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  const salas = (process.env.SALAS || 'pasillo,biblioteca').split(','), N = +(process.env.N || 4);
  const listo = () => page.evaluate(async () => { const p = window.Malkevnia.extensiones?.iluminacion?.pipeline; let n = 0; const t = performance.now(); while (p?.motor?.reflejos?.pendientes && performance.now() - t < 40000) { await window.__pasos(1); n++; } return [n, p?.motor?.reflejos?.pendientes ?? null]; });
  const medir = (id, N) => page.evaluate(async ([id, N]) => {
    const M = window.Malkevnia, s = M.layout.rooms.find(r => r.id === id).spawn, R = M.renderer, gl = R.getContext(), px = new Uint8Array(4);
    M.teleport(s.x, s.z, s.yaw); M.player.pitch = 0; await window.__pasos(6);
    const auto = R.info.autoReset; R.info.autoReset = false; R.info.reset(); const t0 = performance.now();
    for (let i = 0; i < N; i++) { await window.__pasos(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
    const ms = (performance.now() - t0) / N, r = { ms: Math.round(ms), llamadas: Math.round(R.info.render.calls / N), triangulos: Math.round(R.info.render.triangles / N), programas: R.info.programs.length, texturas: R.info.memory.textures };
    R.info.autoReset = auto; return r;
  }, [id, N]);
  console.log('fotos de reflejo pendientes', JSON.stringify(await listo()));
  for (const id of salas) console.log(id.padEnd(12), 'con ', JSON.stringify(await medir(id, N)));
  if (process.env.SIN) {
    await page.evaluate(() => window.Malkevnia.extensiones.iluminacion.alternar(false)); await pasos(2);
    for (const id of salas) console.log(id.padEnd(12), 'sin ', JSON.stringify(await medir(id, N)));
  }
};

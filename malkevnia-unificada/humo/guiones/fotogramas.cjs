// Milisegundos de cada fotograma, uno a uno, en una sala: enseña los tirones de los primeros y el coste estable.
//   SALA=puente N=12
module.exports = async ({ page, seg }) => {
  const sala = process.env.SALA || 'puente', n = +(process.env.N || 12);
  await page.evaluate(id => { const r = Malkevnia.layout.rooms.find(r => r.id === id).spawn; Malkevnia.teleport(r.x, r.z, r.yaw); }, sala);
  const r = await page.evaluate(async n => {
    const M = Malkevnia, R = M.renderer, gl = R.getContext(), px = new Uint8Array(4), out = [], info = R.info, auto = info.autoReset;
    for (let i = 0; i < n; i++) { info.autoReset = false; info.reset(); const p0 = info.programs.length, t = performance.now(); await window.__pasos(1); const cpu = performance.now() - t; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(`${Math.round(performance.now() - t)} ms (${Math.round(cpu)} cpu, ${info.render.calls} dib, ${Math.round(info.render.triangles / 1000)} mil tri, +${info.programs.length - p0} prog, fotos ${M.extensiones.iluminacion?.pipeline?.motor?.reflejos?.pendientes ?? '-'})`); }
    info.autoReset = auto; return out;
  }, n);
  console.log(seg(), sala); for (const l of r) console.log('   ', l);
};

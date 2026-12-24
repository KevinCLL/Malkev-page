// Trabajo que un fotograma le da a la tarjeta gráfica, contado en llamadas (no depende del equipo de pruebas): dibujos,
// triángulos, cambios de destino y de sombreador, resoluciones de multimuestreo y texturas subidas. Sala por sala.
//   SALAS=puente,pasillo…  N=4 fotogramas de media
module.exports = async ({ page, pasos, espera }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  const salas = process.env.SALAS ? process.env.SALAS.split(',') : await page.evaluate(() => window.Malkevnia.layout.rooms.map(r => r.id));
  await page.evaluate(() => {
    const gl = window.Malkevnia.renderer.getContext(), c = window.__gl = { on: false, v: {} }, suma = (k, n = 1) => { if (c.on) c.v[k] = (c.v[k] || 0) + n; };
    const env = (f, fn) => { const o = gl[f]; if (!o) return; gl[f] = function (...a) { fn(...a); return o.apply(this, a); }; };
    let blit = null;
    const tri = (m, n, i = 1) => { suma('dibujos'); if (m === 4) suma('triangulos', n / 3 * i); if (n <= 6 && i === 1) suma('laminas'); };
    env('drawElements', (m, n) => tri(m, n)); env('drawArrays', (m, f, n) => tri(m, n)); env('drawElementsInstanced', (m, n, t, o, i) => tri(m, n, i)); env('drawArraysInstanced', (m, f, n, i) => tri(m, n, i));
    env('bindFramebuffer', () => suma('destinos')); env('useProgram', () => suma('sombreadores')); env('blitFramebuffer', (a, b, w, h) => suma('resoluciones')); env('clear', () => suma('borrados'));
    for (const f of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) env(f, () => suma('texturas'));
    for (const f of ['bufferData', 'bufferSubData']) env(f, (t, d) => { suma('buferes'); suma('bytes', d?.byteLength || 0); });
    for (const f of ['uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1i', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv', 'uniformMatrix3fv', 'uniformMatrix4fv']) env(f, () => suma('uniformes'));
    env('bindTexture', () => suma('texturas-puestas'));
  });
  const N = +(process.env.N || 4);
  for (const id of salas) {
    await page.evaluate(id => { const s = window.Malkevnia.layout.rooms.find(r => r.id === id).spawn; window.Malkevnia.teleport(s.x, s.z, s.yaw); window.Malkevnia.player.pitch = 0; }, id);
    await pasos(6); await espera(80); await pasos(2);
    await page.evaluate(() => { window.__gl.v = {}; window.__gl.on = true; }); await pasos(N);
    const v = await page.evaluate(() => { window.__gl.on = false; return window.__gl.v; });
    console.log(id.padEnd(11), Object.entries(v).map(([k, x]) => `${k} ${Math.round(x / N).toLocaleString('es-ES')}`).join(' · '));
  }
};

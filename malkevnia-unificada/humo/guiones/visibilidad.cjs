// ¿Se nota que las salas cerradas están apagadas? Desde muchos sitios y direcciones pinta el mismo instante dos
// veces, con la visibilidad por salas y con la nave entera encendida, y cuenta los píxeles que cambian.
// Lo correcto es 0 en todos: lo apagado tiene que estar tapado. PARTE=0/3 hace solo un tercio de los sitios.
module.exports = async ({ page, pasos, foto }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  const sitios = await page.evaluate(() => { const M = window.Malkevnia, l = []; for (const s of M.layout.rooms) l.push([s.id, s.spawn.x, s.spawn.z, s.spawn.yaw]); const p = M.rooms.pasillo; for (let k = 1; k < 8; k++) l.push(['pasillo·' + k, p.x0 + (p.x1 - p.x0) * k / 8, p.cz, 0]); return l; });
  let mal = 0; const [parte, partes] = (process.env.PARTE || '0/1').split('/').map(Number);
  for (const [id, x, z, yaw] of sitios.filter((_, i) => i % partes === parte)) {
    const r = await page.evaluate(async ([x, z, yaw]) => {
      const M = window.Malkevnia, V = M.visibilidad, gl = M.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4), out = [];
      const pinta = buf => { M.renderer.setRenderTarget(null); M.renderer.render(M.scene, M.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
      M.teleport(x, z, yaw); M.player.pitch = 0; await window.__pasos(14);
      for (let g = 0; g < 4; g++) {
        M.player.yaw = yaw + g * Math.PI / 2; await window.__pasos(1);
        pinta(a); const n = V.visibles.length; V.pausar(); pinta(b); V.reanudar();
        let d = 0, max = 0; for (let i = 0; i < a.length; i += 4) { const e = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (e > 6) { d++; if (e > max) max = e; } }
        out.push([g * 90, n, d, max]);
      }
      return out;
    }, [x, z, yaw]);
    const peor = Math.max(...r.map(e => e[2])); if (peor > 0) { mal++; console.log('CAMBIA', id, JSON.stringify(r)); if (mal <= 4) { const g = r.find(e => e[2] === peor)[0]; await page.evaluate(([x, z, y]) => { const M = window.Malkevnia; M.teleport(x, z, y); }, [x, z, yaw + g * Math.PI / 180]); await pasos(2); await foto(`v-${id}-${g}-apagada`); await page.evaluate(() => window.Malkevnia.visibilidad.pausar()); await pasos(1); await foto(`v-${id}-${g}-entera`); await page.evaluate(() => window.Malkevnia.visibilidad.reanudar()); } }
    else console.log('igual ', id, r.map(e => e[1] + ' salas').join(' · '));
  }
  console.log(mal ? `RESULTADO: ${mal} sitios cambian` : 'RESULTADO: idéntico en todos los sitios');
};

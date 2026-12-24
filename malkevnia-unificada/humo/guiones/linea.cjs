// Línea de tiempo de dibujos tras entrar en una sala: en cada fotograma, cuántas llamadas van a cada destino.
//   SALAS=proyeccion,bitacora  N=24 fotogramas
module.exports = async ({ page, pasos, espera }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  for (const sala of (process.env.SALAS || 'proyeccion,bitacora').split(',')) {
    const r = await page.evaluate(async ([id, N]) => {
      const M = window.Malkevnia, R = M.renderer, o = R.renderBufferDirect, s = M.layout.rooms.find(r => r.id === id).spawn, filas = [];
      M.teleport(s.x, s.z, s.yaw); M.player.pitch = 0;
      for (let i = 0; i < N; i++) {
        const m = new Map(), t0 = performance.now();
        R.renderBufferDirect = function (cam, esc, geo, mat, obj) { const t = R.getRenderTarget(), k = (t ? `${t.width}×${t.height}` : 'pantalla') + (cam.isOrthographicCamera ? 'o' : '') + (mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial ? ' sombra' : ''); const e = m.get(k) || [0, 0]; e[0]++; e[1] += (geo.index ? geo.index.count : geo.attributes.position?.count || 0) / 3 * (obj.isInstancedMesh ? obj.count : 1); m.set(k, e); return o.apply(this, arguments); };
        await window.__pasos(1); R.renderBufferDirect = o;
        filas.push(`${String(i).padStart(3)} ${String(Math.round(performance.now() - t0)).padStart(5)} ms  ` + [...m].map(([k, [n, t]]) => `${k}: ${n} (${Math.round(t / 1000)}k)`).join(' · '));
        await new Promise(r => setTimeout(r, 15));
      }
      return filas;
    }, [sala, +(process.env.N || 24)]);
    console.log(`== ${sala}\n` + r.join('\n'));
  }
};

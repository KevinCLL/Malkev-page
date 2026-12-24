// Quién dibuja: cada llamada de un fotograma por pase (tamaño del destino) y por dueño (grupo de la escena, módulo o sala).
//   SALA=bitacora  DETALLE=1 lista también los objetos sueltos  TOPE=30 filas
module.exports = async ({ page, pasos, espera }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  for (const sala of (process.env.SALA || 'bitacora').split(',')) {
    await page.evaluate(id => { const M = window.Malkevnia, s = M.layout.rooms.find(r => r.id === id).spawn; M.teleport(s.x, s.z, s.yaw); M.player.pitch = 0; }, sala);
    await pasos(6); await espera(80); await pasos(2);
    const r = await page.evaluate(async ([detalle, tope]) => {
      const M = window.Malkevnia, R = M.renderer, o = R.renderBufferDirect, pases = new Map(), dueños = new Map(), sueltos = new Map();
      const camino = x => { const c = []; for (let p = x; p && !p.isScene; p = p.parent) c.unshift(p.name || p.type); return c; };
      R.renderBufferDirect = function (cam, esc, geo, mat, obj, grupo) {
        const t = R.getRenderTarget(), p = (t ? `${t.width}×${t.height}${t.samples ? ' ms' + t.samples : ''}` : 'pantalla') + ' ' + cam.type.replace('Camera', '') + (mat.type.includes('Depth') ? ' sombra' : '');
        const n = (geo.index ? geo.index.count : geo.attributes.position?.count || 0) / 3 * (obj.isInstancedMesh ? obj.count : 1);
        const suma = (m, k) => { const e = m.get(k) || [0, 0]; e[0]++; e[1] += n; m.set(k, e); };
        const c = camino(obj); suma(pases, p); suma(dueños, p + ' · ' + (c[0] || obj.type)); if (detalle) suma(sueltos, p + ' · ' + c.slice(0, 4).join('/') + ' · ' + (mat.name || mat.type) + (mat.transparent ? ' t' : ''));
        return o.apply(this, arguments);
      };
      await window.__pasos(1); R.renderBufferDirect = o;
      const lista = (m, k) => [...m].sort((a, b) => b[1][0] - a[1][0]).slice(0, k).map(([a, [n, t]]) => `${String(n).padStart(5)}  ${String(Math.round(t)).padStart(8)} tri  ${a}`);
      return { pases: lista(pases, 20), dueños: lista(dueños, tope), sueltos: lista(sueltos, tope) };
    }, [!!process.env.DETALLE, +(process.env.TOPE || 30)]);
    console.log(`== ${sala}\n` + r.pases.join('\n') + '\n -- por dueño\n' + r.dueños.join('\n') + (r.sueltos.length ? '\n -- sueltos\n' + r.sueltos.join('\n') : ''));
  }
};

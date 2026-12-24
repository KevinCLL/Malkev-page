// Inventario de la escena: qué raíces cuelgan de cada sala, cuántas mallas dibujan y si llevan luces dentro.
// Sirve para decidir qué puede esconder unificada/visibilidad.js cuando la puerta está cerrada.
module.exports = async ({ page, pasos, info }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  // desde el centro del pasillo mirando a popa y a proa, lejos de cualquier puerta: lo que cuesta un pasillo cerrado
  for (const yaw of [Math.PI / 2, -Math.PI / 2]) {
    await page.evaluate(y => { const M = window.Malkevnia, p = M.rooms.pasillo; const v = M.visibilidad; M.teleport(p.cx + (window.__dx || 0), p.cz, y); M.player.pitch = 0; }, yaw);
    await pasos(16); const con = await info(); const salas = await page.evaluate(() => window.Malkevnia.visibilidad?.visibles);
    await page.evaluate(() => window.Malkevnia.visibilidad?.pausar()); await pasos(1); const sin = await info(); await page.evaluate(() => window.Malkevnia.visibilidad?.reanudar()); await pasos(1);
    console.log(yaw > 0 ? 'hacia popa' : 'hacia proa', 'llamadas', sin.llamadas, '→', con.llamadas, '· triángulos', sin.triangulos, '→', con.triangulos, '· salas encendidas', JSON.stringify(salas));
  }
  const r = await page.evaluate(() => {
    const M = window.Malkevnia, T = M.THREE, salas = Object.values(M.rooms), out = [];
    const caja = new T.Box3(), c = new T.Vector3();
    for (const o of M.scene.children) {
      let mallas = 0, tri = 0, luces = 0; o.traverse(x => { if (x.isMesh || x.isPoints || x.isLine || x.isSprite) { mallas++; const g = x.geometry; tri += (g?.index ? g.index.count : g?.attributes?.position?.count || 0) / 3 * (x.isInstancedMesh ? x.count : 1); } if (x.isLight) luces++; });
      if (!mallas && !luces) continue;
      caja.setFromObject(o); if (caja.isEmpty()) continue; caja.getCenter(c);
      const s = salas.find(s => c.x > s.x0 && c.x < s.x1 && c.z > s.z0 && c.z < s.z1);
      const dentro = s && caja.min.x > s.x0 - .4 && caja.max.x < s.x1 + .4 && caja.min.z > s.z0 - .4 && caja.max.z < s.z1 + .4;
      out.push({ n: o.name || o.type, sala: s ? s.id + (dentro ? '' : '~') : '—', mallas, tri: Math.round(tri), luces, vis: o.visible, hijos: o.children.length, caja: [caja.min.x, caja.max.x, caja.min.z, caja.max.z].map(v => +v.toFixed(1)).join('/') });
    }
    return out;
  });
  const suma = {}; for (const o of r) { const k = o.sala + (o.luces ? ' (con luces)' : ''); (suma[k] ||= { raices: 0, mallas: 0, tri: 0 }); suma[k].raices++; suma[k].mallas += o.mallas; suma[k].tri += o.tri; }
  console.log(JSON.stringify(suma, null, 1));
  console.log(r.filter(o => o.mallas > 6 || o.luces > 0 && o.mallas).sort((a, b) => b.mallas - a.mallas).map(o => `${o.sala}\t${o.mallas} mallas\t${o.tri} tri\t${o.luces} luces\t${o.vis ? '' : 'oculto '}${o.n} [${o.caja}]`).join('\n'));
  console.log(JSON.stringify(await info()));
};

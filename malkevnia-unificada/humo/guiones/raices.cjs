// Raíces de la escena que la visibilidad por salas dibuja siempre (no caben en una sala): nombre, caja y piezas.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(4);
  console.log((await page.evaluate(() => {
    const M = window.Malkevnia, T = M.THREE, b = new T.Box3(), p = new T.Box3(), l = [];
    const salas = Object.values(M.rooms), en = (x, z, m = 0) => salas.find(r => x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m)?.id;
    l.push('salas ' + salas.map(r => `${r.id} x${r.x0}…${r.x1} z${r.z0}…${r.z1}`).join(' | '));
    for (const o of M.scene.children) {
      let n = 0; b.makeEmpty(); o.traverse(q => { if (!(q.isMesh || q.isPoints || q.isLine || q.isSprite)) return; n++; const g = q.geometry; if (!g || q.isSprite) return; if (!g.boundingBox) g.computeBoundingBox(); p.copy(g.boundingBox).applyMatrix4(q.matrixWorld); if (Number.isFinite(p.min.x)) b.union(p); });
      if (!n || (o.isMesh && o.userData.structural)) continue; const c = b.getCenter(new T.Vector3()), s = en(c.x, c.z);
      const f = v => v.toArray().map(x => Math.abs(x) > 999 ? x.toExponential(0) : x.toFixed(1)).join(',');
      l.push(`${String(n).padStart(4)}  ${(o.name || o.type).padEnd(28)} ${s || 'fuera'}  ${f(b.min)} … ${f(b.max)}  ${Object.keys(o.userData).join(',')} ${o.children.slice(0, 3).map(q => q.name || q.type).join('|')}`);
    }
    return l;
  })).join('\n'));
};

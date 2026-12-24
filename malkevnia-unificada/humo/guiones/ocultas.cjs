// Lo que cada módulo tiene escondido con su propio `visible` al embarcar: aún no ha pasado por la tarjeta gráfica y se estrenará de golpe.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  console.log((await page.evaluate(() => {
    const M = window.Malkevnia, m = new Map(), vistas = new Set();
    const oculta = o => { for (let p = o; p; p = p.parent) if (!p.visible) return p; return null; };
    M.scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine)) return; const h = oculta(o); if (!h) return; const c = []; for (let p = h; p && p !== M.scene; p = p.parent) if (p.name) c.unshift(p.name); const k = c.join('/') || h.type, e = m.get(k) || { n: 0, tri: 0, kb: 0 }; e.n++; const g = o.geometry; e.tri += (g.index?.count || g.attributes.position?.count || 0) / 3 * (o.isInstancedMesh ? o.count : 1); if (!vistas.has(g)) { vistas.add(g); for (const a of [...Object.values(g.attributes), g.index]) e.kb += (a?.array?.byteLength || 0) / 1024; } m.set(k, e); });
    return [...m].sort((a, b) => b[1].kb - a[1].kb).slice(0, 60).map(([k, e]) => `${String(e.n).padStart(4)} mallas ${String(Math.round(e.tri)).padStart(8)} tri ${String(Math.round(e.kb)).padStart(7)} KB  ${k}`);
  })).join('\n'));
};

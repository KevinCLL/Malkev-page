// De qué son los shaders compilados: agrupa las claves de caché por lo que las distingue.
module.exports = async ({ page, pasos, espera, seg }) => {
  const t = await page.evaluate(() => window.Malkevnia.renderer.info.programs.length); console.log(seg(), 'al embarcar', t);
  for (let i = 0; i < 80; i++) { if (await page.evaluate(() => Promise.race([window.Malkevnia.preparada?.then?.(() => true) ?? true, new Promise(r => setTimeout(() => r(false), 50))]))) break; await pasos(1); await espera(100); }
  const r = await page.evaluate(() => {
    const M = window.Malkevnia, usos = new Map();
    M.scene.traverse(o => { let z = o; while (z.parent && z.parent !== M.scene) z = z.parent; for (const m of [].concat(o.material || [])) { const ps = M.renderer.properties.get(m).programs; if (!ps) continue; for (const [k, p] of ps) { if (!usos.has(p)) usos.set(p, new Set()); usos.get(p).add((m.name || m.type) + '@' + (z.name || z.userData.sala || z.type)); } } });
    const actuales = new Set(); M.scene.traverse(o => { for (const m of [].concat(o.material || [])) { const p = M.renderer.properties.get(m).currentProgram; if (p) actuales.add(p); } });
    return M.renderer.info.programs.map(p => ({ k: p.cacheKey, actual: actuales.has(p), u: [...(usos.get(p) || [])].slice(0, 3).join(' '), n: usos.get(p)?.size || 0 }));
  });
  require('fs').writeFileSync('/tmp/claude-0/-home-user/2d5a24f2-b5aa-5ef2-84e8-a01980696cc2/scratchpad/prog-' + (process.env.NOMBRE || 'x') + '.json', JSON.stringify(r));
  console.log(seg(), 'programas', r.length, 'en uso ahora', r.filter(x => x.actual).length, 'sin material de la escena', r.filter(x => !x.n).length);
};

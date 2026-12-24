// Cuántos programas se enlazan hasta embarcar y cuántos hacían falta (necesita --antes humo/sondas/gl-arranque.js).
module.exports = async ({ page }) => {
  const r = await page.evaluate(() => { const A = window.__glArr, M = window.Malkevnia; return { e: A.enlaces, fin: M.renderer.info.programs.length, fases: M.diagnostico?.arranque || null }; });
  const nave = r.e.filter(x => x.l === 0), otros = r.e.filter(x => x.l !== 0), unicos = new Set(nave.map(x => x.h));
  console.log(`enlazados en la nave ${nave.length}, distintos ${unicos.size}, vivos al final ${r.fin}; en otros lienzos ${otros.length}`);
  const cubos = {}; for (const x of r.e) { const k = Math.floor(x.t / 1000); (cubos[k] ||= { nave: 0, otros: 0, kb: 0 }); cubos[k][x.l ? 'otros' : 'nave']++; cubos[k].kb += x.n / 1024; }
  for (const [s, c] of Object.entries(cubos)) console.log(`  ${s} s: nave ${c.nave}, otros ${c.otros}, ${Math.round(c.kb)} KB de código`);
  const por = {}; for (const x of nave) { const k = `${x.nombre || '(sin nombre)'} · ${x.luces} luces`; (por[k] ||= { n: 0, kb: 0 }).n++; por[k].kb += x.n / 1024; }
  for (const [k, v] of Object.entries(por).sort((a, b) => b[1].kb - a[1].kb).slice(0, 14)) console.log(`  ${k}: ${v.n} programas, ${Math.round(v.kb)} KB`);
  if (r.fases) console.log('fases', JSON.stringify(r.fases));
};

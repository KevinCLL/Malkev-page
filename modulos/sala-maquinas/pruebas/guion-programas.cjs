// Dentro de la nave: cuántos programas de sombreadores hay antes de embarcar, de qué módulo es cada uno y en qué se distinguen los de la sala.
// node pruebas/nave.mjs --guion pruebas/guion-programas.cjs --medir --preset ultra --ancho 256 --alto 144 --out …   (deja programas.json en --out)
const fs = require('fs'), path = require('path');
module.exports = async ({ page, pasos, seg }) => {
  await pasos(2);
  const r = await page.evaluate(() => {
    const M = window.Malkevnia, R = M.renderer, P = R.info.programs, de = new Map(P.map(p => [p, { mallas: new Map(), mats: new Set() }]));
    const raiz = o => { const c = []; for (let q = o; q && q !== M.scene; q = q.parent) if (q.name) c.push(q.name); return c.length ? c.at(-1) : '(sin nombre)'; };
    const sala = o => { for (let q = o; q; q = q.parent) if (/^sala-maquinas/.test(q.name)) return true; return false; };
    M.scene.traverse(o => { for (const m of [].concat(o.material || [])) { const q = R.properties.get(m); for (const w of new Set([...(q.programs?.values?.() || []), q.currentProgram].filter(Boolean))) { const d = de.get(w); if (!d) continue; const k = (sala(o) ? 'SALA ' : '') + raiz(o); d.mallas.set(k, (d.mallas.get(k) || 0) + 1); d.mats.add(m); } } });
    const flags = m => ({ tipo: m.type, nombre: m.name, side: m.side, transparent: m.transparent, blending: m.blending, vertexColors: m.vertexColors, alphaTest: m.alphaTest, fog: m.fog, flat: m.flatShading, dith: m.dithering, tone: m.toneMapped, premul: m.premultipliedAlpha, a2c: m.alphaToCoverage, mapas: Object.keys(m).filter(k => m[k]?.isTexture), defines: m.defines, clave: String(m.customProgramCacheKey?.() ?? '').slice(0, 160), env: !!m.envMap });
    return P.map(p => { const d = de.get(p); return { nombre: p.name, id: p.id, usado: p.usedTimes, clave: p.cacheKey, mallas: [...d.mallas], mats: [...d.mats].slice(0, 4).map(flags), sala: [...d.mallas.keys()].some(k => /^SALA/.test(k)) }; });
  });
  const out = path.resolve(process.argv[process.argv.indexOf('--out') + 1]); fs.writeFileSync(path.join(out, 'programas.json'), JSON.stringify(r));
  const mia = r.filter(p => p.sala), std = p => p.mats.some(m => /Standard|Physical/.test(m.tipo));
  console.log(seg(), 'programas', r.length, '· con material Standard', r.filter(std).length, '· de la sala', mia.length, '· Standard de la sala', mia.filter(std).length);
};

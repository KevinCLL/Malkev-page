// Dentro de la nave: saca a ficheros el código de todos los sombreadores que hay al embarcar, con de quién es cada uno, para medirlos con el
// compilador de Direct3D. node pruebas/nave.mjs --guion pruebas/guion-fuentes.cjs --antes pruebas/espia-fuentes.js --medir --preset ultra --out …
const fs = require('fs'), path = require('path');
module.exports = async ({ page, pasos, seg }) => {
  await pasos(2);
  const L = await page.evaluate(() => {
    const M = window.Malkevnia, R = M.renderer, huella = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
    const de = new Map(), raiz = o => { let n = ''; for (let q = o; q && q !== M.scene; q = q.parent) if (q.name) n = q.name; return n || '(sin nombre)'; };
    const donde = o => { const c = []; for (let q = o; q && q !== M.scene && c.length < 3; q = q.parent) if (q.name) c.push(q.name); return c.join('<'); };
    M.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const w of R.properties.get(m).programs?.values?.() || []) { const d = de.get(w.program) || de.set(w.program, { raiz: new Set(), donde: new Set(), tipo: m.type, nombre: m.name, n: 0 }).get(w.program); d.raiz.add(raiz(o)); d.donde.add(donde(o)); d.n++; } });
    const claves = new Map(R.info.programs.map(w => [w.program, w.cacheKey]));
    return window.__P.map(q => { const d = de.get(q.p); return { v: q.v, f: q.f, hv: huella(q.v), hf: huella(q.f), raiz: d ? [...d.raiz].slice(0, 5) : [], donde: d ? [...d.donde].slice(0, 4) : [], tipo: d?.tipo, nombre: d?.nombre, n: d?.n || 0, vivo: claves.has(q.p) }; });
  });
  const out = path.resolve(process.argv[process.argv.indexOf('--out') + 1], 'glsl'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  for (const q of L) { fs.writeFileSync(`${out}/${q.hv}.vert`, q.v); fs.writeFileSync(`${out}/${q.hf}.frag`, q.f); delete q.v; delete q.f; }
  fs.writeFileSync(`${out}/lista.json`, JSON.stringify(L, null, 1)); console.log(seg(), 'enlazados', L.length, '· vivos', L.filter(q => q.vivo).length, '· de la sala', L.filter(q => q.raiz.some(r => /^sala-maquinas/.test(r))).length);
};

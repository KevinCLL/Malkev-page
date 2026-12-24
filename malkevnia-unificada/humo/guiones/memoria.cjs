// Memoria de vídeo y programas: qué texturas pesan más, cuánto suman y cuántos shaders hay (y de quién).
// NIVEL=medio cambia de nivel después de preparar y cuenta cuántos shaders nuevos pide ese cambio.
module.exports = async ({ page, pasos, espera, seg }) => {
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => Promise.race([window.Malkevnia.preparada?.then?.(() => true) ?? true, new Promise(r => setTimeout(() => r(false), 50))]))) break; await pasos(1); await espera(100); }
  console.log(seg(), 'preparada', JSON.stringify(await page.evaluate(() => window.Malkevnia.preparada)));
  const foto = () => page.evaluate(() => {
    const M = window.Malkevnia, R = M.renderer, vistos = new Map();
    const peso = t => { const i = t.image; if (!i) return 0; const w = i.width ?? i.videoWidth ?? i[0]?.width ?? 0, h = i.height ?? i.videoHeight ?? i[0]?.height ?? 0, d = i.depth || (Array.isArray(i) ? i.length : 1); const bpp = t.type === 1016 ? 8 : t.type === 1015 ? 16 : t.format === 1028 ? 1 : 4; return w * h * d * bpp * (t.generateMipmaps || t.mipmaps?.length > 1 ? 1.333 : 1); };
    const mete = (t, de) => { if (t?.isTexture && !vistos.has(t)) vistos.set(t, de); };
    M.scene.traverse(o => { let raiz = o; while (raiz.parent && raiz.parent !== M.scene) raiz = raiz.parent; const de = (raiz.name || raiz.userData.sala || raiz.type) + '/' + (o.name || o.type);
      for (const m of [].concat(o.material || [])) { for (const k in m) mete(m[k], de + '.' + k); if (m.uniforms) for (const [k, u] of Object.entries(m.uniforms)) { if (Array.isArray(u?.value)) u.value.forEach(x => mete(x, de + '.' + k)); else mete(u?.value, de + '.' + k); } } });
    const l = [...vistos].map(([t, de]) => ({ de, w: t.image?.width ?? 0, h: t.image?.height ?? 0, mb: peso(t) / 1048576, subida: !!R.properties.get(t).__webglTexture }));
    const sub = l.filter(x => x.subida); sub.sort((a, b) => b.mb - a.mb);
    let geo = 0; const gs = new Set(); M.scene.traverse(o => { const g = o.geometry; if (!g || gs.has(g)) return; gs.add(g); for (const a of Object.values(g.attributes || {})) geo += a.array?.byteLength || 0; geo += g.index?.array?.byteLength || 0; if (o.instanceMatrix) geo += o.instanceMatrix.array.byteLength; });
    const prog = {}; for (const p of R.info.programs) { const k = (p.name || '?') + (/#define TONE_MAPPING|ACESFilmic/.test('') ? '' : ''); prog[k] = (prog[k] || 0) + 1; }
    return { texturas: l.length, subidas: sub.length, mbTexturas: Math.round(sub.reduce((s, x) => s + x.mb, 0)), geometriaMB: +(geo / 1048576).toFixed(1), programas: R.info.programs.length, prog, mayores: sub.slice(0, 25).map(x => `${x.mb.toFixed(1)} MB ${x.w}×${x.h} ${x.de}`), claves: R.info.programs.map(p => p.cacheKey) };
  });
  const a = await foto(); const claves = new Set(a.claves); delete a.claves; console.log(JSON.stringify(a, null, 1));
  if (process.env.NIVEL) {
    await page.evaluate(async n => { const RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href); RP.applyPreset(null, null, n); }, process.env.NIVEL);
    await pasos(3); await espera(300);
    const b = await foto(); console.log(`tras pasar a ${process.env.NIVEL}: programas ${b.programas}, nuevos ${b.claves.filter(k => !claves.has(k)).length}, reutilizados ${b.claves.filter(k => claves.has(k)).length}`);
  }
};

// Quién vuelve a subir texturas y búferes a la tarjeta gráfica sin parar, y de qué tamaño. SALAS=puente,camarote  N=30 fotogramas
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  await page.evaluate(() => {
    const T = window.Malkevnia.THREE, c = window.__sub = { on: false, v: new Map() };
    const quien = () => (new Error().stack || '').split('\n').slice(3, 7).map(l => l.replace(/^\s*at\s*/, '').replace(/https?:\/\/[^/]+\//, '').replace(/\?[^:)]*/, '').replace(/^.*\((.*)\)$/, '$1')).filter(l => !/three\.module/.test(l)).slice(0, 2).join(' < ');
    const anota = (que, kb) => { if (!c.on) return; const k = que + ' ' + quien(), e = c.v.get(k) || { n: 0, kb: 0 }; e.n++; e.kb += kb; c.v.set(k, e); };
    const d = Object.getOwnPropertyDescriptor(T.Texture.prototype, 'needsUpdate'); Object.defineProperty(T.Texture.prototype, 'needsUpdate', { configurable: true, set(v) { if (v) { const i = this.image; anota('textura', (i?.width || 0) * (i?.height || 0) * 4 / 1024); } d.set.call(this, v); } });
    const b = Object.getOwnPropertyDescriptor(T.BufferAttribute.prototype, 'needsUpdate'); Object.defineProperty(T.BufferAttribute.prototype, 'needsUpdate', { configurable: true, set(v) { if (v) anota('búfer', (this.array?.byteLength || 0) / 1024); b.set.call(this, v); } });
  });
  const N = +(process.env.N || 30);
  for (const id of (process.env.SALAS || 'puente,camarote').split(',')) {
    await page.evaluate(id => { const s = window.Malkevnia.layout.rooms.find(r => r.id === id).spawn; window.Malkevnia.teleport(s.x, s.z, s.yaw); }, id); await pasos(6);
    await page.evaluate(() => { window.__sub.v.clear(); window.__sub.on = true; }); await pasos(N);
    const l = await page.evaluate(() => { window.__sub.on = false; return [...window.__sub.v].map(([k, e]) => [k, e.n, Math.round(e.kb)]).sort((a, b) => b[2] - a[2]); });
    console.log(`== ${id}, en ${N} fotogramas`); for (const [k, n, kb] of l.slice(0, 16)) console.log(`  ×${String(n).padEnd(4)} ${String(kb).padStart(7)} KB  ${k.slice(0, 150)}`);
  }
};

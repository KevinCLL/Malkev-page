// Mallas que cuelgan directamente de la escena: cuántas hay por material y cuáles podrían ir fundidas en una.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  const r = await page.evaluate(() => {
    const M = window.Malkevnia, m = new Map(), en = (x, z) => Object.values(M.rooms).find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)?.id || 'fuera';
    for (const o of M.scene.children) if (o.isMesh) {
      const a = [].concat(o.material)[0], k = `${a.type.replace('Material', '')} ${a.uuid.slice(0, 4)} ${a.name || ''}${a.transparent ? ' t' : ''}${a.map ? ' mapa ' + (a.map.image?.width || '?') + '×' + (a.map.image?.height || '?') + ' ' + a.map.uuid.slice(0, 4) : ''} #${a.color?.getHexString()}`;
      const e = m.get(k) || { n: 0, tri: 0, salas: {}, ud: {}, geo: new Set(), ej: '' }; e.n++; e.tri += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; const s = en(o.position.x, o.position.z); e.salas[s] = (e.salas[s] || 0) + 1; for (const q of Object.keys(o.userData)) e.ud[q] = (e.ud[q] || 0) + 1; e.geo.add(o.geometry.type + (o.matrixAutoUpdate ? '' : '!')); e.ej ||= o.name; m.set(k, e);
    }
    return [...m].sort((a, b) => b[1].n - a[1].n).map(([k, e]) => `${String(e.n).padStart(4)} ${String(Math.round(e.tri)).padStart(6)} tri  ${k}  ${JSON.stringify(e.salas)} ud ${JSON.stringify(e.ud)} ${[...e.geo].join(',')} ${e.ej}`);
  });
  console.log(r.length, 'materiales'); console.log(r.slice(0, +(process.env.TOPE || 90)).join('\n'));
};

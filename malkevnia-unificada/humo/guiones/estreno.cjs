// ¿Qué queda por estrenar a bordo? Entra en cada sala, da una vuelta entera y anota lo que la tarjeta gráfica ve por
// primera vez: programas (con el material que lo pide), texturas y geometrías. Cada estreno es un posible tirón.
//   Con --medir, como quien tiene tarjeta gráfica. SALAS=…  GIROS=6  VUELTAS=1
module.exports = async ({ page, pasos, espera, seg }) => {
  console.log(seg(), 'preparada', JSON.stringify(await page.evaluate(() => window.Malkevnia.preparada ?? null)));
  await pasos(4);
  await page.evaluate(() => {
    const M = window.Malkevnia, R = M.renderer, gl = R.getContext(), e = window.__est = { tex: [], geo: 0, bytes: 0 };
    for (const f of ['texImage2D', 'texStorage2D', 'texImage3D', 'texStorage3D', 'compressedTexImage2D']) { const o = gl[f]; gl[f] = function (...a) { const w = f.startsWith('texSt') ? a[3] : typeof a[3] === 'number' && a.length > 6 ? a[3] : a[5]?.width, h = f.startsWith('texSt') ? a[4] : typeof a[4] === 'number' && a.length > 6 ? a[4] : a[5]?.height; e.tex.push(`${f.slice(3, 9)} ${w}×${h}`); return o.apply(this, a); }; }
    const b = gl.bufferData; gl.bufferData = function (t, d, u) { e.geo++; e.bytes += d?.byteLength || 0; return b.apply(this, arguments); };
    window.__dueños = nuevos => { const usos = new Map(); M.scene.traverse(o => { let z = o; const c = []; while (z && z !== M.scene) { if (z.name) c.unshift(z.name); z = z.parent; } for (const m of [].concat(o.material || [])) { const ps = R.properties.get(m).programs; if (ps) for (const p of ps.values()) { if (nuevos.has(p)) { if (!usos.has(p)) usos.set(p, new Set()); usos.get(p).add((m.name || m.type) + ' @ ' + c.slice(0, 3).join('/')); } } } }); return [...nuevos].map(p => [...(usos.get(p) || ['fuera de la escena: ' + (p.name || p.type || '') ])].slice(0, 2).join(' + ')); };
  });
  const salas = process.env.SALAS ? process.env.SALAS.split(',') : await page.evaluate(() => window.Malkevnia.layout.rooms.map(r => r.id)), G = +(process.env.GIROS || 6);
  for (let v = 0; v < +(process.env.VUELTAS || 1); v++) for (const id of salas) {
    const r = await page.evaluate(async ([id, G]) => {
      const M = window.Malkevnia, R = M.renderer, e = window.__est, s = M.layout.rooms.find(r => r.id === id).spawn, antes = new Set(R.info.programs); e.tex.length = 0; e.geo = 0; e.bytes = 0; let peor = 0, normal = [];
      for (let g = 0; g < G; g++) { M.teleport(s.x, s.z, s.yaw + g * 2 * Math.PI / G); M.player.pitch = 0; for (let i = 0; i < 3; i++) { const t = performance.now(); await window.__pasos(1); const d = performance.now() - t; peor = Math.max(peor, d); normal.push(d); await new Promise(r => setTimeout(r, 12)); } }
      const nuevos = new Set(R.info.programs.filter(p => !antes.has(p))); normal.sort((a, b) => a - b);
      const cuenta = new Map(); for (const t of e.tex) cuenta.set(t, (cuenta.get(t) || 0) + 1);
      return { nuevos: nuevos.size, quien: window.__dueños(nuevos), tex: [...cuenta].map(([k, n]) => `${n}×${k}`), geo: e.geo, kb: Math.round(e.bytes / 1024), peor: Math.round(peor), normal: Math.round(normal[normal.length >> 1]), pend: M.extensiones?.iluminacion?.pipeline?.motor?.reflejos?.pendientes };
    }, [id, G]);
    console.log(`${id.padEnd(11)} programas ${r.nuevos} · texturas ${r.tex.length ? r.tex.slice(0, 8).join(', ') : 0} · búferes ${r.geo} (${r.kb} KB) · peor ${r.peor} ms, normal ${r.normal} ms · fotos pendientes ${r.pend}`);
    for (const q of r.quien) console.log('      · ' + q.slice(0, 200));
  }
};

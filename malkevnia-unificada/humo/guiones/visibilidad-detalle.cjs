// Qué piezas faltan en una mirada concreta por culpa de la criba de visibilidad: enciende una a una las apagadas y mira si cambia algo.
//   SITIOS='x,z,yaw,pitch;x,z,yaw,pitch'  MINIMO=20 píxeles
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  for (const s of (process.env.SITIOS || '37.5,16,7.85,0').split(';')) {
    const [x, z, yaw, pitch] = s.split(',').map(Number);
    const r = await page.evaluate(async ([x, z, yaw, pitch, minimo]) => {
      const M = window.Malkevnia, V = M.visibilidad, R = M.renderer, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4);
      const pinta = buf => { R.setRenderTarget(null); R.render(M.scene, M.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
      const cambia = () => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) d++; return d; };
      M.teleport(x, z, yaw); M.player.pitch = pitch; await window.__pasos(12); M.player.yaw = yaw; M.player.pitch = pitch; await window.__pasos(1);
      const antes = new Map(); M.scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) antes.set(o, o.layers.mask); });
      pinta(a); V.pausar(); const despues = new Map(); for (const o of antes.keys()) despues.set(o, o.layers.mask); V.reanudar(); pinta(b); const ruido = cambia();
      const l = [], caja = new M.THREE.Box3();
      for (const [o, m] of antes) { const n = despues.get(o); if (n === m) continue; const q = o.layers.mask; o.layers.mask = n; pinta(b); o.layers.mask = q; const d = cambia(); if (d >= minimo) { const c = []; for (let p = o; p && !p.isScene; p = p.parent) c.unshift(p.name || p.type); caja.setFromObject(o); const f = v => v.toArray().map(x => x.toFixed(2)).join(','); l.push(`${d} px  ${c.join('/')} · ${o.material?.type}${o.material?.transparent ? ' t' : ''} · ${f(caja.min)} … ${f(caja.max)}`); } }
      return { salas: V.visibles, fuera: V.exterior, ruido, l };
    }, [x, z, yaw, pitch, +(process.env.MINIMO || 20)]);
    console.log(`== ${s} salas ${r.salas.join(',')} exterior ${r.fuera} ruido ${r.ruido}`); for (const q of r.l) console.log('   ' + q);
  }
};

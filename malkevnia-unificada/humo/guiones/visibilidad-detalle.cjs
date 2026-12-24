// Cuando visibilidad.cjs dice que algo cambia, esto dice qué: SITIOS="juegos:90,ordenador:180" enciende una a una las
// raíces apagadas (y luego las piezas de las culpables) y cuenta los píxeles que cambia cada una.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  for (const s of (process.env.SITIOS || 'juegos:90').split(',')) {
    const [id, g] = s.split(':');
    const r = await page.evaluate(async ([id, g]) => {
      const M = window.Malkevnia, V = M.visibilidad, gl = M.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4);
      const sp = M.layout.rooms.find(r => r.id === id).spawn, yaw = sp.yaw + g * Math.PI / 180;
      const pinta = buf => { M.renderer.setRenderTarget(null); M.renderer.render(M.scene, M.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); };
      const difs = () => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) n++; return n; };
      M.teleport(sp.x, sp.z, yaw); M.player.pitch = 0; await window.__pasos(16);
      pinta(a); const vis = V.visibles, porRaiz = new Map();
      for (const raiz of M.scene.children) raiz.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.mask === 0) { if (!porRaiz.has(raiz)) porRaiz.set(raiz, []); porRaiz.get(raiz).push(o); } });
      const prueba = l => { l.forEach(o => { o.layers.mask = 1; }); pinta(b); l.forEach(o => { o.layers.mask = 0; }); return difs(); };
      const ruta = o => { const l = []; for (let p = o; p && p !== M.scene; p = p.parent) l.unshift(p.name || p.type); return l.slice(0, 5).join('>') + ' [' + (o.geometry?.type || '') + ' ' + (o.material?.type || '') + ' transp=' + o.material?.transparent + ' dt=' + o.material?.depthTest + ' dw=' + o.material?.depthWrite + ' orden=' + o.renderOrder + '] en ' + o.getWorldPosition(new M.THREE.Vector3()).toArray().map(n => n.toFixed(2)).join(','); };
      // primero por mitades: la mayoría no pinta nada
      const culpables = []; const busca = l => { if (!l.length || !prueba(l)) return; if (l.length === 1) { culpables.push([prueba(l), ruta(l[0])]); return; } const m = l.length >> 1; busca(l.slice(0, m)); busca(l.slice(m)); };
      busca([...porRaiz.values()].flat());
      const puertas = M.scene.children.filter(o => o.isMesh && Math.abs(o.userData?.s) === 1).map(o => [o.position.x.toFixed(2), o.position.z.toFixed(2), o.matrixWorld.elements[12].toFixed(2), o.matrixWorld.elements[14].toFixed(2)].join(' ')).filter((_, i, l) => i % 2 === 0);
      return { vis, culpables, puertas };
    }, [id, +g]);
    console.log(s, JSON.stringify(r.vis)); for (const [n, t] of r.culpables) console.log('   ' + n + ' px', t); if (process.env.PUERTAS) console.log('   puertas', r.puertas.join(' | '));
  }
};

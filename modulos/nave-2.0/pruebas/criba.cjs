// criba.cjs · Lo que cuesta el panel del pasillo, y si se nota que la nave deje de dibujarlo cuando no se ve. Para humo/visita.cjs:  [PARTE=0/8] … --guion pruebas/criba.cjs
// Cada mirada se pinta cuatro veces en el mismo instante: con la criba y con la nave entera, y las dos con el panel y sin él.
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  const sitios = await page.evaluate(() => {
    const M = window.Malkevnia, l = [], P = Math.PI; for (const s of M.layout.rooms) l.push([s.id, s.spawn.x, s.spawn.z, [0, 1, 2, 3].map(g => [s.spawn.yaw + g * P / 2, 0])]);
    for (const d of M.layout.doors) { const x = d.x + d.width / 2, z = d.z + d.depth / 2; for (const [a, b] of [[0, 0], [1.2, .4], [-1.2, -.3], [2.3, .6], [-2.4, -.7]]) { const h = d.width > d.depth; l.push(['puerta ' + d.between.join('-') + ` ${a}`, h ? x + b : x + a, h ? z + a : z + b, [0, 1, 2, 3].map(g => [g * P / 2 + a, a * .1])]); } }
    for (let x = 14; x < 32; x += 2.2) l.push([`pasillo ${x.toFixed(1)}`, x, 12 + (x % 3 - 1) * .5, [0, 1, 2, 3].map(g => [g * P / 2 + x, 0])]); return l;
  });
  console.log('piezas del panel', JSON.stringify(await page.evaluate(() => { const g = window.Malkevnia.scene.getObjectByName('registros').parent; window.__panel = []; g.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) window.__panel.push([o, o.visible]); }); return window.__panel.map(([o]) => [o.name, (o.geometry.index?.count || o.geometry.attributes.position.count) / 3 | 0]); })));
  const [parte, partes] = (process.env.PARTE || '0/1').split('/').map(Number); let n = 0, con = 0, sin = 0, todo = 0, peor = 0, suyas = 0, ajenas = 0;
  for (const [id, x, z, l] of sitios.filter((_, i) => i % partes === parte)) {
    const r = await page.evaluate(async ([x, z, l]) => {
      const M = window.Malkevnia, V = M.visibilidad, R = M.renderer, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, B = [0, 1, 2, 3].map(() => new Uint8Array(w * h * 4)), out = [];
      const pinta = b => { R.setRenderTarget(null); R.info.autoReset = false; R.info.reset(); R.render(M.scene, M.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); R.info.autoReset = true; return R.info.render.calls; };
      const dif = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) d++; return d; };
      M.teleport(x, z, l[0][0]); await window.__pasos(8);
      for (const [yaw, pitch] of l) {
        M.player.yaw = yaw; M.player.pitch = pitch; await window.__pasos(1); const P = window.__panel, pon = si => { for (const [o, v] of P) o.visible = si && v; };
        const a = pinta(B[0]); pon(false); const b = pinta(B[1]); V.pausar(); pinta(B[3]); pon(true); const c = pinta(B[2]); V.reanudar();
        out.push({ yaw, con: a, sin: b, todo: c, d: dif(B[0], B[2]), dsin: dif(B[1], B[3]) });
      }
      return out;
    }, [x, z, l]);
    for (const e of r) { n++; con += e.con; sin += e.sin; todo += e.todo; peor = Math.max(peor, e.con - e.sin); suyas += Math.max(0, e.d - e.dsin); ajenas += e.dsin; if (e.d > e.dsin) console.log('SE NOTA', id, JSON.stringify(e)); }
  }
  console.log(`${n} miradas · dibujos por mirada: ${(todo / n).toFixed(0)} con todo, ${(con / n).toFixed(1)} con la criba, ${(sin / n).toFixed(1)} sin el panel; lo más que ha sumado el panel, ${peor}`);
  console.log(`píxeles que cambian por no dibujar lo tapado: ${ajenas} de la nave, ${suyas} del panel`); console.log(suyas ? 'RESULTADO: el panel se nota' : 'RESULTADO: todo bien');
};

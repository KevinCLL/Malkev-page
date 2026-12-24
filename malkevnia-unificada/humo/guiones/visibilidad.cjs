// ¿Se nota lo que la visibilidad por salas deja de dibujar? Desde muchos sitios y direcciones pinta el mismo instante dos
// veces, con la criba y con la nave entera encendida, y cuenta los píxeles que cambian. Lo correcto es 0 en todos: lo apagado
// tiene que estar tapado. PARTE=0/3 hace solo un tercio de los sitios.  AZAR=60 añade sitios y miradas al azar (SEMILLA=1)
module.exports = async ({ page, pasos, foto }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  const sitios = await page.evaluate(([azar, semilla]) => {
    const M = window.Malkevnia, l = [], P = Math.PI; let n = semilla; const r = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    for (const s of M.layout.rooms) l.push([s.id, s.spawn.x, s.spawn.z, [0, 1, 2, 3].map(g => [s.spawn.yaw + g * P / 2, 0])]);
    const p = M.rooms.pasillo; for (let k = 1; k < 12; k++) l.push(['pasillo·' + k, p.x0 + (p.x1 - p.x0) * k / 12, p.cz + (k % 3 - 1) * .8, [0, 1, 2, 3, 4, 5].map(g => [g * P / 3 + k, (g % 3 - 1) * .5])]);
    for (const d of M.layout.doors) { const x = d.x + d.width / 2, z = d.z + d.depth / 2; for (const [a, b] of [[0, 0], [1.2, .4], [-1.2, -.3], [2.3, .6], [-2.4, -.7]]) { const h = d.width > d.depth; l.push(['puerta ' + d.between.join('-') + ` ${a}`, h ? x + b : x + a, h ? z + a : z + b, [0, 1, 2, 3].map(g => [g * P / 2 + a, a * .1])]); } }
    const salas = Object.values(M.rooms); for (let k = 0; k < azar; k++) { const s = salas[Math.floor(r() * salas.length)]; l.push([`azar ${k} ${s.id}`, s.x0 + .5 + r() * (s.x1 - s.x0 - 1), s.z0 + .5 + r() * (s.z1 - s.z0 - 1), [0, 1, 2].map(() => [r() * 2 * P, (r() - .5) * 1.6])]); }
    return l;
  }, [+(process.env.AZAR || 0), +(process.env.SEMILLA || 1)]);
  let mal = 0, miradas = 0, antes = 0, ahora = 0; const [parte, partes] = (process.env.PARTE || '0/1').split('/').map(Number);
  for (const [id, x, z, l] of sitios.filter((_, i) => i % partes === parte)) {
    const r = await page.evaluate(async ([x, z, l]) => {
      const M = window.Malkevnia, V = M.visibilidad, R = M.renderer, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, a = new Uint8Array(w * h * 4), b = new Uint8Array(w * h * 4), out = [];
      const pinta = buf => { R.setRenderTarget(null); R.info.autoReset = false; R.info.reset(); R.render(M.scene, M.camera); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); R.info.autoReset = true; return R.info.render.calls; };
      M.teleport(x, z, l[0][0]); await window.__pasos(12);
      for (const [yaw, pitch] of l) {
        M.player.yaw = yaw; M.player.pitch = pitch; await window.__pasos(1);
        const c1 = pinta(a), n = V.visibles.length; V.pausar(); const c2 = pinta(b); V.reanudar();
        let d = 0, max = 0; for (let i = 0; i < a.length; i += 4) { const e = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (e > 6) { d++; if (e > max) max = e; } }
        out.push([yaw, pitch, n, d, max, c1, c2]);
      }
      return out;
    }, [x, z, l]);
    miradas += r.length; for (const e of r) { ahora += e[5]; antes += e[6]; }
    const peor = r.reduce((p, e) => e[3] > p[3] ? e : p); if (peor[3] > 0) {
      mal++; console.log('CAMBIA', id, `x ${x.toFixed(2)} z ${z.toFixed(2)}`, JSON.stringify(r.filter(e => e[3]).map(e => ({ yaw: +e[0].toFixed(2), pitch: +e[1].toFixed(2), salas: e[2], pixeles: e[3], max: e[4] }))));
      if (mal <= 6) { await page.evaluate(([x, z, y, p]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = p; }, [x, z, peor[0], peor[1]]); await pasos(2); const n = id.replace(/[^\w]+/g, '-'); await foto(`v-${n}-criba`); await page.evaluate(() => window.Malkevnia.visibilidad.pausar()); await pasos(1); await foto(`v-${n}-entera`); await page.evaluate(() => window.Malkevnia.visibilidad.reanudar()); }
    }
  }
  console.log(`${miradas} miradas · dibujos por mirada: ${(antes / miradas).toFixed(0)} con todo encendido, ${(ahora / miradas).toFixed(0)} con la criba`);
  console.log('reparto', JSON.stringify(await page.evaluate(() => window.Malkevnia.visibilidad.resumen())));
  console.log(mal ? `RESULTADO: ${mal} sitios cambian` : 'RESULTADO: idéntico en todos los sitios');
};

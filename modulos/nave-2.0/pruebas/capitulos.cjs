// capitulos.cjs · Con la nave por debajo, abre cada capítulo que haya y mira que llegue a su sitio sin un aviso.   CAPS=vigia,sextante (vacío, todos)
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  let mal = 0; const hasta = async (f, tope, arg) => { const t = Date.now(); while (!await page.evaluate(f, arg)) { if (Date.now() - t > tope * 1000) return false; await pasos(1); await espera(40); } return true; };
  await page.evaluate(() => { const M = window.Malkevnia; M.teleport(21.6, 11.4, 0.05); M.player.pitch = -0.1; }); await pasos(4); await page.keyboard.press('KeyE');
  await hasta(() => !!window.Malkevnia.modos.instancia?.historia, 120); await espera(2000); await pasos(3); const todos = await page.evaluate(() => { window.H = Malkevnia.modos.instancia.historia; return H.capitulos.filter(c => c.listo).map(c => c.id); });
  for (const id of process.env.CAPS ? process.env.CAPS.split(',') : todos) {
    const t = Date.now(); await page.evaluate(id => { window.__cap = null; H.capitulo(id, { viaje: false }).catch(e => { window.__cap = String(e?.stack || e).slice(0, 400); }); }, id);
    const ok = await hasta(id => window.__cap || (H.donde === 'sitio' && H.C?.cap?.id === id && H.C.enPaso), 120, id), r = await page.evaluate(async () => { for (let i = 0; i < 90; i++) H.M.avanzar(1 / 30, i === 89); return { error: window.__cap, donde: H.donde, paso: H.C?.enPaso, sitio: H.M.sitio?.ficha.id, zona: H.M.zona?.id, triangulos: H.M.renderer?.info.render.triangles, texturas: H.M.renderer?.info.memory.textures, js: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0 }; });
    await pasos(2); await foto('cap-' + id); if (!ok || r.error) mal++; console.log(seg(), ok && !r.error ? '✓' : '✗ FALLA', id, ((Date.now() - t) / 1000).toFixed(1) + ' s', JSON.stringify(r));
  }
  await page.evaluate(() => { Malkevnia.modos.salir?.(); }); const v = await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60); if (!v) mal++; await espera(700); await pasos(3); console.log(seg(), v ? '✓' : '✗ FALLA', 'de vuelta en la nave', JSON.stringify(await page.evaluate(() => { const i = Malkevnia.renderer.info; return [i.memory.geometries, i.memory.textures, i.programs.length, performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0]; })));
  console.log(mal ? 'FALLOS: ' + mal : 'TODO BIEN');
};

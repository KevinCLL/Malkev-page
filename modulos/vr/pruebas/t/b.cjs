const L = require('./lib.cjs'); const { ok, cerca } = L;
(async () => {
  const { b, p, errs } = await L.abrir();
  const rayo = () => p.evaluate(() => __demo.vr.inputs.map(i => [i.mano, i.apunta, i.agarra, i.arco]));
  try {
    await L.entrar(p);
    await L.irA(p, 6.2, 5.1, 0);
    await L.mirarA(p, 6.2, 1.52, 3.4); let r = await rayo(); ok(r.some(i => i[0] === 'right' && /Orbe medio/.test(i[1])), 'el rayo derecho apunta al orbe', r);
    await L.foto(p, 'b1-orbe'); await L.gatillo(p);
    ok(await p.evaluate(() => __demo.orbes[1].pulso > 0.1), 'gatillo: el orbe suena');
    // panel con botones
    await L.irA(p, 8.4, 5.6, -2.1); await L.mirarA(p, 10.1, 1.5, 6.7); r = await rayo(); ok(r.some(i => /Núcleo/.test(i[1])), 'apunta al núcleo', r);
    await L.gatillo(p); await L.esperar(p, 400);
    ok(await p.evaluate(() => __demo.vr.panelOpen && __demo.vr._interno.lector.mesh.visible), 'panel grande con botones'); await L.foto(p, 'b2-panel');
    ok(await L.boton(p, 'lector', 'x1'), 'botón Luz cian'); await L.foto(p, 'b3-panel-hover');
    const col = await p.evaluate(() => { let c = null; __demo.scene.traverse(o => { if (o.isPointLight && Math.abs(o.getWorldPosition(new o.position.constructor()).x - 10.1) < .1) c = o.color.getHexString(); }); return c; });
    ok(col === '7fd6ff', 'el botón del panel cambia la luz del núcleo', col);
    await L.boton(p, 'lector', 'cerrar'); ok(!(await p.evaluate(() => __demo.vr.panelOpen)), 'cerrar panel con el rayo');
    // menú y destinos
    await L.tecla(p, 'KeyR'); ok(await p.evaluate(() => __demo.vr._interno.menu.mesh.visible), 'B abre el menú'); await L.foto(p, 'b4-menu');
    await L.boton(p, 'menu', 'tab:ir'); await L.foto(p, 'b5-ir');
    ok(await L.boton(p, 'menu', 'ir:1'), 'ir al ventanal'); await L.esperar(p, 900);
    let h = await L.cabeza(p); ok(cerca(h.x, 5.4, .1) && cerca(h.z, 1.1, .1), 'llega al ventanal', h); await L.foto(p, 'b6-ventanal');
    // cubo
    await L.irA(p, 7.4, 7.5, -2.3); await L.mirarA(p, 8.3, 1.14, 8.3); r = await rayo(); ok(r.some(i => /Cubo/.test(i[1])), 'apunta al cubo', r);
    await p.evaluate(() => { __demo.emu.estado.agarre = true; }); await L.esperar(p, 500);
    ok(await p.evaluate(() => __demo.cubo.agarrado), 'cubo agarrado'); await L.mirarA(p, 6, 1.5, 6, 700); await L.foto(p, 'b7-cubo');
    const y0 = await p.evaluate(() => { const v = __demo.cubo.obj.getWorldPosition(new __demo.camera.position.constructor()); return [v.x, v.y, v.z].map(n => +n.toFixed(2)); });
    await p.evaluate(() => { __demo.emu.estado.agarre = false; }); await L.esperar(p, 1500);
    const y1 = await p.evaluate(() => __demo.cubo.obj.position.toArray().map(n => +n.toFixed(2)));
    ok(y0[1] > .8 && cerca(y1[1], .14, .1), 'al soltarlo cae al suelo', [y0, y1]);
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

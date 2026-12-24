const L = require('./lib.cjs'); const { ok, cerca } = L;
(async () => {
  const { b, p, errs } = await L.abrir();
  const rayo = () => p.evaluate(() => __demo.vr.inputs.map(i => [i.mano, i.apunta, i.agarra, i.arco]));
  try {
    await L.entrar(p); await L.irA(p, 7.6, 5.4, -.7);
    let bz = await p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.visible).map(b => [b.userData.item.label, +b.userData.alfa.toFixed(2)])); ok(bz.length === 2, 'balizas de terminal y butaca', bz);
    await L.mirarA(p, 10.9, 1.15, 3); let r = await rayo(); ok(r.some(i => /bitácora/.test(i[1])), 'el rayo apunta a la baliza', r); await L.foto(p, 'd1-baliza');
    await L.gatillo(p); await L.esperar(p, 700); let h = await L.cabeza(p);
    ok(Math.hypot(h.x - 10.9, h.z - 3) < 1.8, 'la baliza lejana te lleva a su lado', h); ok(!(await p.evaluate(() => __demo.vr.panelOpen)), 'y todavía no abre nada');
    await L.mirarA(p, 10.9, 1.15, 3); await L.foto(p, 'd2-cerca');
    await L.gatillo(p); await L.esperar(p, 500); ok(await p.evaluate(() => __demo.vr.panelOpen), 'de cerca se usa'); await L.foto(p, 'd3-bitacora');
    const pg = await p.evaluate(() => __demo.vr._interno.panelAbierto?.paginas.length); ok(pg >= 1, 'páginas del texto', pg);
    await L.tecla(p, 'KeyF'); ok(!(await p.evaluate(() => __demo.vr.panelOpen)), 'A cierra el panel');
    // salto inválido sobre el núcleo y contra la pared
    await L.irA(p, 7.2, 6.4, -1.6); await L.mirarA(p, 10.1, .4, 6.7);
    await p.keyboard.down('Space'); await L.esperar(p, 600);
    let m = await p.evaluate(() => ({ destino: __demo.vr._interno.ctls.some(c => c.arcoDestino), col: '#' + __demo.vr._interno.arco.material.color.getHexString(), n: __demo.vr._interno.arco.count })); ok(!m.destino && m.col === '#ff8fb1', 'sobre el núcleo el salto no vale (rosa)', m); await L.foto(p, 'd4-invalido');
    const antes = await L.cabeza(p); await p.keyboard.up('Space'); await L.esperar(p, 600); h = await L.cabeza(p); ok(cerca(h.x, antes.x, .03) && cerca(h.z, antes.z, .03), 'y al soltar no te mueve', h);
    // salto válido
    await L.irA(p, 6, 8.4, 0); await L.mirarA(p, 8.2, 0, 5.6); await p.keyboard.down('Space'); await L.esperar(p, 600);
    m = await p.evaluate(() => ({ destino: __demo.vr._interno.ctls.some(c => c.arcoDestino), pos: __demo.vr._interno.marcador.position.toArray().map(n => +n.toFixed(2)) })); ok(m.destino, 'salto válido', m); await L.foto(p, 'd5-valido');
    await p.keyboard.up('Space'); await L.esperar(p, 700); h = await L.cabeza(p); ok(cerca(h.x, m.pos[0], .1) && cerca(h.z, m.pos[2], .1), 'aterriza en el marcador', h);
    // andar con viñeta, giro por pasos
    await L.irA(p, 4.2, 8.6, 0); const x0 = await L.cabeza(p); await p.keyboard.down('KeyW'); await L.esperar(p, 700);
    const v = await p.evaluate(() => { const u = __demo.vr._interno.vineta; return [u.visible, +u.material.uniforms.uInner.value.toFixed(2)]; }); await L.foto(p, 'd6-vineta'); await p.keyboard.up('KeyW'); await L.esperar(p, 200);
    h = await L.cabeza(p); ok(x0.z - h.z > .5 && v[0], 'anda con el stick y sale la viñeta', [x0, h, v]);
    const y0 = h.yaw; await L.tecla(p, 'KeyE'); h = await L.cabeza(p); ok(cerca(h.yaw - y0, -Math.PI / 6, .03), 'giro de 30° a la derecha', h.yaw - y0);
    // mirada: sin mandos
    await p.evaluate(() => { const c = __demo.emu.dispositivo.controllers; c.left.connected = false; c.right.connected = false; });
    ok(await L.hasta(p, () => __demo.vr._interno.soloMirada, 9000), 'sin mandos pasa a apuntar con la cabeza');
    await L.irA(p, 6.2, 5.1, 0); await L.mirarA(p, 6.2, 1.52, 3.4, 200); await p.evaluate(() => { __demo.orbes[1].pulso = 0; });
    ok(await L.hasta(p, () => __demo.orbes[1].pulso > .1, 7000), 'mirar fijo usa el orbe'); await L.foto(p, 'd7-mirada');
    await L.mirarA(p, 8.5, 0, 6.4, 200); ok(await L.hasta(p, () => Math.abs(__demo.vr.head.x - 8.5) < .3 && Math.abs(__demo.vr.head.z - 6.4) < .3, 9000), 'mirar fijo al suelo te lleva', await L.cabeza(p));
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

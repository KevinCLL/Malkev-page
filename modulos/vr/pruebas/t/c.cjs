const L = require('./lib.cjs'); const { ok, cerca } = L;
(async () => {
  const { b, p, errs } = await L.abrir();
  try {
    await L.entrar(p); await L.irA(p, 6.2, 5.1, 0);
    await p.keyboard.press('KeyH'); await L.esperar(p, 900);
    let i = await p.evaluate(() => __demo.vr.inputs); ok(i.length === 2 && i.every(k => k.esMano), 'dos manos', i.map(k => [k.mano, k.esMano]));
    await L.mirarA(p, 6.2, 1.52, 3.4); await L.foto(p, 'c1-manos');
    await L.gatillo(p); ok(await p.evaluate(() => __demo.orbes[1].pulso > 0.1), 'pellizco: usa el orbe');
    // pellizco mantenido: arco
    await L.irA(p, 6, 8.4, 0); await L.mirarA(p, 4.6, 0, 5.9);
    await p.evaluate(() => { __demo.emu.estado.gatillo = true; }); await L.esperar(p, 1100);
    const a = await p.evaluate(() => ({ arco: __demo.vr.inputs.map(i => i.arco), m: __demo.vr._interno.marcador.visible, pos: __demo.vr._interno.marcador.position.toArray().map(n => +n.toFixed(2)) })); ok(a.arco.includes(true) && a.m, 'pellizco mantenido: arco de salto', a); await L.foto(p, 'c2-arco');
    await p.evaluate(() => { __demo.emu.estado.gatillo = false; }); await L.esperar(p, 900);
    let h = await L.cabeza(p); ok(cerca(h.x, a.pos[0], .15) && cerca(h.z, a.pos[2], .15), 'salta al punto', h);
    // reloj
    await L.irA(p, 6, 7, 0); await p.evaluate(() => { __demo.emu.estado.pitch = -.35; });
    ok(!(await p.evaluate(() => __demo.vr._interno.muneca.mesh.visible)), 'sin gesto no hay menú de muñeca');
    await p.keyboard.press('KeyX'); await L.esperar(p, 900);
    ok(await p.evaluate(() => __demo.vr._interno.muneca.mesh.visible), 'mirarse la muñeca saca la botonera'); await L.foto(p, 'c3-reloj');
    // tocar con el dedo el botón del centro (ajustes)
    const c = await L.centroBoton(p, 'muneca', 'menu');
    const r = await p.evaluate(async c => {
      const { vr, emu } = __demo, V = __demo.camera.position.constructor, Q = __demo.camera.quaternion.constructor;
      const der = vr._interno.ctls.find(k => k.src && k.mano === 'right'), tip = der.hand.joints['index-finger-tip'];
      const inv = vr.rig.matrixWorld.clone().invert(), pt = tip.getWorldPosition(new V()).applyMatrix4(inv);
      const st = emu.estado, dev = emu.dispositivo.hands.right, p0 = new V(dev.position.x, dev.position.y, dev.position.z), q0 = new Q(dev.quaternion.x, dev.quaternion.y, dev.quaternion.z, dev.quaternion.w);
      const off = pt.sub(p0), meta = new V(...c).applyMatrix4(inv), n = new V(0, 0, 1).applyQuaternion(vr._interno.muneca.mesh.quaternion).applyQuaternion(vr.rig.quaternion.clone().invert());
      const poner = z => { st.fijas.right = { p: meta.clone().addScaledVector(n, z).sub(off), q: q0 }; };
      const pausa = ms => new Promise(r => setTimeout(r, ms)), traza = [];
      for (const z of [.06, .05, .04, .03, .02, .012, .004, -.004]) { poner(z); await pausa(170); traza.push([z, vr._interno.ctls.find(k => k.mano === 'right')?.hover?.boton?.id ?? null, vr._interno.menu.mesh.visible]); if (vr._interno.menu.mesh.visible) break; }
      return { traza, menu: vr._interno.menu.mesh.visible };
    }, c);
    ok(r.menu, 'tocar con el índice abre los ajustes', r.traza); await L.foto(p, 'c4-dedo');
    await p.evaluate(() => { __demo.emu.estado.fijas = {}; __demo.emu.estado.reloj = false; }); await L.esperar(p, 500); await L.foto(p, 'c5-menu-manos');
    await L.boton(p, 'menu', 'giro:45'); ok((await p.evaluate(() => __demo.vr.settings.giro)) === '45', 'pellizco sobre un botón del menú');
    await L.boton(p, 'menu', 'salir'); await L.esperar(p, 1200); ok((await p.evaluate(() => __demo.vr.active)) === null, 'salir desde el menú');
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

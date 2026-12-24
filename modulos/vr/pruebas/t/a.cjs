const L = require('./lib.cjs'); const { ok, cerca } = L;
(async () => {
  const { b, p, errs } = await L.abrir();
  try {
    await L.entrar(p);
    let h = await L.cabeza(p); ok(cerca(h.y, 1.6), 'de pie: altura real 1,6', h);
    ok(cerca(h.x, 6) && cerca(h.z, 8.4), 'sale donde el jugador');
    ok((await p.evaluate(() => __demo.vr._interno.altura.refTipo)) === 'local-floor', 'referencia local-floor');
    await L.foto(p, 'a1-entrada');
    await p.evaluate(() => __demo.vr.set({ postura: 'sentado' })); await L.esperar(p, 1500);
    h = await L.cabeza(p); ok(cerca(h.y, 1.65), 'sentado: ojos a 1,65', h);
    await p.keyboard.press('KeyC'); await L.esperar(p, 1800);
    h = await L.cabeza(p); ok(cerca(h.y, 1.23, 0.1), 'al sentarte de verdad baja con tu cabeza', h);
    await p.evaluate(() => __demo.vr.recenter()); await L.esperar(p, 1200);
    h = await L.cabeza(p); ok(cerca(h.y, 1.65), 'medir altura la devuelve a 1,65', h);
    await p.evaluate(() => __demo.vr.set({ postura: 'de-pie' })); await L.esperar(p, 1200);
    h = await L.cabeza(p); ok(cerca(h.y, 1.18), 'de pie otra vez: manda la altura real (1,18)', h);
    await p.keyboard.press('KeyC'); await L.hasta(p, () => __demo.vr.head.y > 1.58, 6000);
    h = await L.cabeza(p); ok(cerca(h.y, 1.6), 'levantado: 1,6', h);
    // butaca
    await L.irA(p, 8.7, 3.1, 0);
    await p.evaluate(() => __demo.interactables.find(i => /Sentarse/.test(i.label)).run()); await L.esperar(p, 1700);
    h = await L.cabeza(p); ok(cerca(h.y, 1.18) && cerca(h.x, 8.7, .1) && cerca(h.z, 1.93, .1), 'en la butaca: ojos a 1,18 mirando al ventanal', h);
    await L.mirarA(p, 9, 1.5, -10); await L.foto(p, 'a2-butaca');
    await L.tecla(p, 'KeyW', 500); await L.esperar(p, 1500);
    h = await L.cabeza(p); ok(cerca(h.y, 1.6) && cerca(h.x, 7.7, .15), 'el stick te levanta', h);
    // pared: dar pasos reales hasta meter la cabeza en el muro
    await L.irA(p, 11.3, 5, -Math.PI / 2);
    await p.evaluate(() => { const st = __demo.emu.estado; st.yaw = -Math.PI / 2 - __demo.vr.rig.rotation.y; st.pitch = 0; }); await L.esperar(p, 300);
    await p.keyboard.down('ArrowUp'); await L.hasta(p, () => __demo.vr._interno.muro.mesh.visible, 12000); await p.keyboard.up('ArrowUp'); await L.esperar(p, 900);
    const m = await p.evaluate(() => ({ muro: __demo.vr._interno.muro.mesh.visible, f: __demo.vr._interno.vineta.material.uniforms.uFade.value, x: __demo.vr.head.x }));
    ok(m.muro && m.f > 0.5, 'cabeza en la pared: fundido y aviso', m); await L.foto(p, 'a3-pared');
    await p.keyboard.press('Escape'); await L.esperar(p, 1200);
    const s = await p.evaluate(() => ({ act: __demo.vr.active, fov: __demo.camera.fov, padre: __demo.camera.parent?.name ?? null, start: !document.getElementById('start').hidden }));
    ok(s.act === null && s.fov === 72 && !s.padre && s.start, 'salir restaura la cámara', s);
  } catch (e) { ok(false, 'excepción ' + e.message); }
  await L.fin(b, errs);
})();

const L = require('./lib.cjs'); const { ok, cerca } = L;
(async () => {
  const { b, p, errs } = await L.abrir({ ctx: { viewport: { width: 851, height: 393 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' } });
  // mirada en el visor: móvil apaisado (screen.orientation.angle 90). yaw = rumbo, pitch = arriba
  const orienta = (yaw, pitch) => p.evaluate(([yaw, pitch]) => {
    // quaternion deseado de la cámara -> alpha/beta/gamma por búsqueda numérica sencilla
    const T = __demo.camera.quaternion.constructor, E = __demo.camera.rotation.constructor, V = __demo.camera.position.constructor;
    const orient = (screen.orientation?.angle || 0) * Math.PI / 180;
    const meta = new T().setFromEuler(new E(pitch, yaw, 0, 'YXZ'));
    // inversa: q = Q(beta,alpha,-gamma) * q1 * qz(-orient)  =>  Q = meta * qz(orient) * q1^-1
    const q1 = new T(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), qz = new T().setFromAxisAngle(new V(0, 0, 1), orient);
    const Q = meta.clone().multiply(qz).multiply(q1.clone().invert()); const e = new E().setFromQuaternion(Q, 'YXZ');
    window.__or = { alpha: e.y * 180 / Math.PI, beta: e.x * 180 / Math.PI, gamma: -e.z * 180 / Math.PI };
    if (!window.__orT) window.__orT = setInterval(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', window.__or)), 30);
  }, [yaw, pitch]);
  const mira = async (x, y, z, ms = 500) => {
    const [yaw, pitch] = await p.evaluate(([x, y, z]) => { const h = __demo.vr.head; const dx = x - h.x, dy = y - h.y, dz = z - h.z; return [Math.atan2(-dx, -dz) - __demo.vr.rig.rotation.y, Math.atan2(dy, Math.hypot(dx, dz))]; }, [x, y, z]);
    await orienta(yaw, pitch); await L.esperar(p, ms);
  };
  try {
    await p.goto('http://127.0.0.1:8765/index.html'); await p.waitForFunction(() => window.__demo, null, { timeout: 40000 }); await L.esperar(p, 800); await L.foto(p, 'g0-inicio');
    await orienta(1.1, 0);   // el sensor da un rumbo cualquiera: al entrar debe mirar donde el jugador
    await p.tap('#bCarton'); await p.waitForFunction(() => __demo.vr.active === 'carton', null, { timeout: 10000 }); await L.esperar(p, 1300);
    let h = await L.cabeza(p); ok(cerca(h.yaw, 0, .05) && cerca(h.y, 1.65), 'entra mirando al frente, ojos a 1,65', h);
    ok(await p.evaluate(() => __demo.vr._interno.carton.sensor), 'giroscopio en marcha'); await L.foto(p, 'g1-carton');
    await mira(6.2, 1.52, 3.4); let hit = await p.evaluate(() => __demo.vr._interno.mirada.hit?.item?.label); 
    await L.hasta(p, () => __demo.vr._interno.mirada.t > .9, 4000); await L.foto(p, 'g2-permanencia');
    ok(await L.hasta(p, () => __demo.orbes[1].pulso > .1 || __demo.orbes[0].pulso > .1 || __demo.orbes[2].pulso > .1, 5000), 'mirar fijo usa el orbe', hit);
    // toque: saltar al suelo
    await mira(8, 0, 6); await p.touchscreen.tap(600, 200); await L.esperar(p, 900); h = await L.cabeza(p); ok(cerca(h.x, 8, .3) && cerca(h.z, 6, .3), 'toque: salta a donde miras', h);
    await mira(10.1, 1.4, 6.7); await p.touchscreen.tap(600, 200); await L.esperar(p, 700); ok(await p.evaluate(() => __demo.vr.panelOpen), 'toque: abre el panel del núcleo'); await L.foto(p, 'g3-panel');
    const c = await L.centroBoton(p, 'lector', 'cerrar'); await mira(...c, 300); ok(await L.hasta(p, () => !__demo.vr.panelOpen, 5000), 'mirar fijo CERRAR cierra el panel');
    // sin corrección de lente
    await p.evaluate(() => __demo.vr.set({ lente: false })); await L.esperar(p, 500); await L.foto(p, 'g4-sin-lente'); await p.evaluate(() => __demo.vr.set({ lente: true }));
    // mirar a los pies: ajustes y salir
    await mira(...(await p.evaluate(() => { const h = __demo.vr.head, y = h.yaw; return [h.x - Math.sin(y) * .42, h.y - .84, h.z - Math.cos(y) * .42]; })), 700); ok(await p.evaluate(() => __demo.vr._interno.pies.mesh.visible), 'mirando a los pies salen Ajustes y Salir'); await L.foto(p, 'g5-pies');
    const m = await L.centroBoton(p, 'pies', 'menu'); await mira(...m, 200); ok(await L.hasta(p, () => __demo.vr._interno.menu.mesh.visible, 6000), 'y con la mirada se abren los ajustes'); await mira(...(await L.centroBoton(p, 'menu', 'separacion:61')), 900); await L.foto(p, 'g6-ajustes');
    ok(await L.hasta(p, () => __demo.vr.settings.separacion === '61', 5000), 'cambia la distancia entre lentes'); await mira(...(await L.centroBoton(p, 'menu', 'cerrar')), 200); await L.hasta(p, () => !__demo.vr._interno.menu.mesh.visible, 5000);
    await p.click('button[aria-label="Salir del visor de cartón"]'); await L.esperar(p, 900);
    const s = await p.evaluate(() => ({ act: __demo.vr.active, fov: __demo.camera.fov, start: !document.getElementById('start').hidden, restos: [...document.querySelectorAll('button')].some(b => b.textContent === '✕') }));
    ok(s.act === null && s.start && !s.restos, 'salir con la ✕', s); await L.foto(p, 'g6-salida');
  } catch (e) { ok(false, 'excepción ' + e.message); await L.foto(p, 'g-error'); }
  await L.fin(b, errs);
})();

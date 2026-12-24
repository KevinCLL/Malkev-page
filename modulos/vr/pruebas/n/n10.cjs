// recreativas con los mandos: apuntar a la máquina, sentarse, jugar con sticks y botones, levantarse
const { nave, dentro, sala, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, tecla } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  console.log('ext', await p.evaluate(() => Object.keys(Malkevnia.extensiones)), 'luz', await p.evaluate(() => Malkevnia.extensiones.iluminacion?.activa));
  await sala(p, 'recreativa'); await foto(p, 'n10-sala');
  const m = await p.evaluate(() => { const s = Malkevnia.extensiones.recreativas.sala, i = s.interacciones.find(i => i.maquina === 'cinturon'), c = s.centroPantalla(s.maquinas.find(m => m.id === 'cinturon')); __demo.vr.teleport(i.x, i.z, Math.atan2(i.x - c.x, i.z - c.z)); return [c.x, c.y, c.z]; }); await p.waitForTimeout(1200);
  await mirarA(p, ...m, 900); const a = await apunta(p); ok(/Jugar a/.test(a?.label || ''), 'se apunta a la máquina', a); await foto(p, 'n10-apunta');
  await gatillo(p); ok(await hasta(p, () => Malkevnia.extensiones.recreativas.sala.activa?.id === 'cinturon', 8000), 'se sienta');
  ok(await hasta(p, () => __demo.vr.panelOpen, 15000), 'instrucciones al lado', await panel(p)); await p.waitForTimeout(1200); await p.evaluate(() => { __demo.emu.estado.pitch = 0; }); await p.waitForTimeout(500); await foto(p, 'n10-sentado');
  const d = await p.evaluate(() => { const s = Malkevnia.extensiones.recreativas.sala, c = s.centroPantalla(s.activa), h = __demo.vr.head; return +Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z).toFixed(2); }); ok(d > 0.5 && d < 0.85, 'distancia a la pantalla', d);
  const est = () => p.evaluate(() => { const a = Malkevnia.extensiones.recreativas.sala.activa; return a ? [a.juego.estado, [...a.pulsados].join()] : null; });
  const L = (x, y) => p.evaluate(([x, y]) => __demo.emu.dispositivo.controllers.left.updateAxes('thumbstick', x, y), [x, y]);
  console.log('estado', await est());
  // el emulador maneja el mando derecho; el izquierdo se mueve con WASD, que aquí se los queda la máquina: se manda el stick a mano
  await gatillo(p, 400); await p.waitForTimeout(500); console.log('tras gatillo', await est()); if ((await est())?.[0] !== 'jugando') { await gatillo(p, 400); await p.waitForTimeout(400); }
  ok((await est())?.[0] === 'jugando', 'empieza la partida', await est());
  await p.evaluate(() => { const c = __demo.emu.dispositivo.controllers.left, u = c.updateAxes.bind(c); c.updateAxes = (n, x, y) => u(n, window.__sx ?? x, window.__sy ?? y); window.__sx = 1; window.__sy = 0; }); await p.waitForTimeout(700); const der = await est(); ok(/right/.test(der?.[1] || ''), 'el stick mueve', der); await foto(p, 'n10-jugando');
  await p.evaluate(() => { window.__sx = 0; }); await p.waitForTimeout(500); ok(!/right/.test((await est())?.[1] || ''), 'y se suelta');
  const h0 = await p.evaluate(() => [__demo.vr.head.x, __demo.vr.head.z]);
  await pulsarEnPanel(p, 'cerrar'); ok(await hasta(p, () => !Malkevnia.extensiones.recreativas.sala.activa && !Malkevnia.player.seated, 12000), 'se levanta'); await p.waitForTimeout(1500); console.log(await estado(p), h0);
  const h1 = await p.evaluate(() => [__demo.vr.head.x, __demo.vr.head.z]); await tecla(p, 'KeyS', 700); const h2 = await p.evaluate(() => [__demo.vr.head.x, __demo.vr.head.z]); ok(Math.hypot(h2[0] - h1[0], h2[1] - h1[1]) > 0.1, 'vuelve a andar', [h1, h2]); await foto(p, 'n10-fin');
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

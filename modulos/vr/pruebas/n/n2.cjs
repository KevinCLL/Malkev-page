// puente: andar, puertas, pasos, balizas, consola del capitán, avisos y salida al universo
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, tecla, ir, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave(); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__pasos = []; const A = window.AudioNave; if (A?.setWalking) { const f = A.setWalking; A.setWalking = v => { __pasos.push(v); return f.call(A, v); }; } window.__ev = []; for (const n of ['use', 'room', 'teleport', 'vr', 'mode']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  await p.waitForTimeout(900);
  console.log('balizas', JSON.stringify(await p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.userData.item).map(b => [b.userData.item.label, +b.userData.alfa.toFixed(2), +b.position.y.toFixed(2)]))));
  // andar hacia la puerta del puente (al oeste)
  const e0 = await estado(p); await tecla(p, 'KeyS', 1500); const e1 = await estado(p);
  ok(Math.hypot(e1.x - e0.x, e1.z - e0.z) > 1, 'andar con el stick', [e0.x, e1.x]);
  ok(await p.evaluate(() => __pasos.includes(true) && __pasos.at(-1) === false), 'pasos encendidos y apagados', await p.evaluate(() => __pasos));
  await foto(p, 'n2-puente');
  // consola del capitán
  await sala(p, 'terminal').catch(() => {}); console.log('salas', await p.evaluate(() => Malkevnia.layout.rooms.map(r => r.id).join(',')));
  const c = await p.evaluate(() => { const i = __nave.interact.find(i => /consola del capit/i.test(i.label)); return { x: i.x, z: i.z, r: i.r }; });
  await ir(p, c.x, c.z - 1, Math.PI); await p.waitForTimeout(500); console.log('sala', await estado(p));
  await mirarA(p, c.x, 1.15, c.z, 700); console.log('apunta', await apunta(p)); await foto(p, 'n2-consola0');
  await gatillo(p); await p.waitForTimeout(1800); console.log(await estado(p)); const q = await panel(p); ok(q?.eb === 'Consola', 'teclado de órdenes', q); await foto(p, 'n2-consola1');
  await pulsarEnPanel(p, 'x1'); await p.waitForTimeout(900); await mirarA(p, c.x, 1.3, c.z + 1.6, 700); await foto(p, 'n2-consola2');
  await pulsarEnPanel(p, 'cerrar'); await p.waitForTimeout(900); const e2 = await estado(p); ok(!e2.sentado && !(await panel(p)), 'levantarse de la consola', e2);
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

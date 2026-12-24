// sala de juegos: apuntar a una caja con el rayo, cogerla, ficha dentro del casco, siguiente, devolver
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'item', 'room', 'teleport']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  await sala(p, 'juegos'); console.log(await estado(p));
  console.log('balizas', JSON.stringify(await p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.userData.item).map(b => [b.userData.item.label, +b.userData.alfa.toFixed(2)]))));
  const k = await p.evaluate(() => { const g = Malkevnia.modules.kallax.group; return { x: g.position.x, z: g.position.z }; });
  await foto(p, 'n3-lejos');
  await p.evaluate(([x, z]) => __demo.vr.teleport(x, z - 1.4, Math.PI), [k.x - 0.5, k.z]); await p.waitForTimeout(1000);
  let a = null; for (const y of [1.25, 1.0, 1.4, 0.8]) { await mirarA(p, k.x - 0.6, y, k.z, 700); a = await apunta(p); if (a?.externo) break; }
  ok(a?.externo && /^Coger «/.test(a.label), 'el rayo elige una caja', a); await foto(p, 'n3-apunta');
  await gatillo(p); await p.waitForTimeout(1600); const q = await panel(p);
  ok(await p.evaluate(() => Malkevnia.modules.kallax.isOpen), 'caja cogida'); ok(q?.cierre === 'DEVOLVER' && q.titulo, 'ficha dentro del casco', q);
  const d = await p.evaluate(() => { const c = __demo.vr.controllers.find(k => k.mano === 'right'), v = c.ray.position.clone(); let m = null; const id = __ev.filter(e => e[0] === 'item').at(-1)[1].id; Malkevnia.modules.kallax.group.traverse(o => { if (!m && o.userData.kx?.id === id) m = o.userData.kx.mesh; }); c.ray.getWorldPosition(v); const w = v.clone(); m.getWorldPosition(w); return +v.distanceTo(w).toFixed(3); });
  ok(d < 0.4, 'la caja va en la mano (distancia al mando)', d); await foto(p, 'n3-caja');
  await p.evaluate(() => { __demo.emu.estado.pitch -= 0.25; }); await p.waitForTimeout(500); await foto(p, 'n3-caja2');
  await pulsarEnPanel(p, 'x1'); await p.waitForTimeout(1500); const q2 = await panel(p); ok(q2 && q2.titulo !== q.titulo, 'caja siguiente', q2?.titulo); await foto(p, 'n3-siguiente');
  await pulsarEnPanel(p, 'cerrar'); await p.waitForTimeout(1200); ok(!(await panel(p)) && await p.evaluate(() => !Malkevnia.modules.kallax.isOpen), 'devuelta a su sitio'); await foto(p, 'n3-devuelta');
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

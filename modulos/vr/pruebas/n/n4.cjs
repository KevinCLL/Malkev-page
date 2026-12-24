// biblioteca: apuntar a un libro, sacarlo, darle la vuelta, siguiente, devolver; y lo mismo con la mirada (sin mandos)
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'item']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  await sala(p, 'biblioteca'); console.log(await estado(p));
  const g = await p.evaluate(() => { const g = Malkevnia.modules.libreria.group; g.updateWorldMatrix(true, false); return { x: g.position.x, z: g.position.z }; });
  await p.evaluate(([x, z]) => __demo.vr.teleport(x + 1.35, z, Math.PI / 2), [g.x, g.z]); await p.waitForTimeout(1000);
  // el centro de unos cuantos libros a la altura de los ojos, de cerca a lejos
  const donde = await p.evaluate(() => { const T = Malkevnia.THREE, g = Malkevnia.modules.libreria.group, h = __demo.vr.head, l = [], m = new T.Matrix4(), v = new T.Vector3(); g.updateWorldMatrix(true, true); for (const o of g.children) if (o.name === 'libros') for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); l.push([v.x, v.y, v.z, Math.hypot(v.x - h.x, v.z - h.z) + Math.abs(v.y - 1.4)]); } return l.sort((a, b) => a[3] - b[3]).filter((_, i) => i % 9 === 0).slice(0, 6); });
  let a = null, obj = null; for (const q of donde) { await mirarA(p, q[0], q[1], q[2], 700); a = await apunta(p); obj = q; if (a?.externo) break; }
  ok(a?.externo && /^Sacar «/.test(a.label), 'el rayo elige un libro', a); await foto(p, 'n4-apunta');
  await gatillo(p); await p.waitForTimeout(1900); let q = await panel(p);
  ok(await p.evaluate(() => !!Malkevnia.modules.libreria.abierto), 'libro sacado', q?.titulo); ok(q?.cierre === 'DEVOLVER' && q.botones.length === 3, 'ficha dentro del casco', q);
  const dist = () => p.evaluate(() => { const c = __demo.vr.controllers.find(k => k.mano === 'right'), v = c.ray.position.clone(); c.ray.getWorldPosition(v); const l = Malkevnia.modules.libreria.group.children.filter(o => o.name === 'libro-en-mano' && o.visible).map(o => { const w = v.clone(); o.getWorldPosition(w); return [+v.distanceTo(w).toFixed(3), o.scale.toArray().map(n => +n.toFixed(3))]; }); return l; });
  const d = await dist(); ok(d.some(x => x[0] < 0.4), 'el libro va en la mano', d); await foto(p, 'n4-libro');
  await pulsarEnPanel(p, 'x0'); await p.waitForTimeout(1400); await foto(p, 'n4-vuelta');
  await pulsarEnPanel(p, 'x2'); await p.waitForTimeout(1900); const q2 = await panel(p); ok(q2 && q2.titulo !== q.titulo, 'libro siguiente', q2?.titulo); console.log('manos', JSON.stringify(await dist())); await foto(p, 'n4-siguiente');
  await pulsarEnPanel(p, 'cerrar'); await p.waitForTimeout(1500); ok(!(await panel(p)) && await p.evaluate(() => !Malkevnia.modules.libreria.abierto), 'devuelto a su sitio'); await foto(p, 'n4-devuelto');
  // sin mandos: con la cabeza
  await p.evaluate(() => { const d = __demo.emu.dispositivo; d.controllers.right.connected = d.controllers.left.connected = false; });
  await hasta(p, () => __demo.vr._interno.soloMirada, 25000); await mirarA(p, obj[0], obj[1], obj[2], 600); await hasta(p, () => __demo.vr.panelOpen, 25000); await p.waitForTimeout(1500);
  q = await panel(p); ok(!!q, 'la mirada fija saca un libro', q?.titulo); await foto(p, 'n4-mirada');
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

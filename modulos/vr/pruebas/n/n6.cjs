// cine: elegir un póster con el rayo, encender el proyector, sentarse en la butaca y levantarse
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, tecla, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'item', 'screening']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  await sala(p, 'proyeccion'); console.log(await estado(p)); await foto(p, 'n6-sala');
  const bal = () => p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.userData.item && b.userData.alfa > .3).map(b => [b.userData.item.label, ...b.position.toArray().map(v => +v.toFixed(2))])); console.log('balizas', JSON.stringify(await bal()));
  // póster
  const pos = await p.evaluate(() => { const l = __nave.interact.filter(i => /^Ver «/.test(i.label)), h = __demo.vr.head; l.sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)); return { x: l[0].x, z: l[0].z, label: l[0].label, n: l.length }; }); console.log(pos);
  const T = await p.evaluate(() => { const M = Malkevnia, T = M.THREE, rc = new T.Raycaster(), h = __demo.vr.head, o = new T.Vector3(h.x, 1.6, h.z); for (let y = 0; y < 6.28; y += .06) for (const py of [0, .1, -.1]) { const d = new T.Vector3(-Math.sin(y) * Math.cos(py), Math.sin(py), -Math.cos(y) * Math.cos(py)); rc.set(o, d); const r = M.modules.cine.pick(rc); if (r?.type === 'poster' && Math.hypot(r.slot?.x ?? 0) >= 0 && r.film?.title === 'Ghost in the Shell') { return [o.x + d.x * 3, o.y + d.y * 3, o.z + d.z * 3]; } } return null; });
  if (T) { await mirarA(p, ...T, 800); const a = await apunta(p); ok(a?.externo && /^Ver «/.test(a.label), 'el rayo elige un póster', a); await foto(p, 'n6-poster'); await gatillo(p); await p.waitForTimeout(1200); console.log('panel tras elegir', await panel(p)); } else ok(false, 'no se ve ningún póster desde la entrada');
  // proyector
  const pr = (await bal()).find(q => /proyector/i.test(q[0])); if (pr) { await mirarA(p, pr[1], pr[2], pr[3], 800); console.log(await apunta(p)); await gatillo(p); await p.waitForTimeout(1200); if (await p.evaluate(() => Malkevnia.modules.cine.mode !== 'proyeccion')) { await mirarA(p, pr[1], pr[2], pr[3], 800); console.log(await apunta(p)); await gatillo(p); await p.waitForTimeout(900); } }
  ok(await p.evaluate(() => Malkevnia.modules.cine.mode === 'proyeccion'), 'proyector encendido', await p.evaluate(() => Malkevnia.modules.cine.mode));
  // butaca
  const but = await p.evaluate(() => { const i = __nave.interact.find(i => /butaca/i.test(i.label)); return [i.x, i.z]; });
  await p.evaluate(([x, z]) => { const r = Malkevnia.rooms.proyeccion; __demo.vr.teleport(x, z + 1.6, 0); }, but); await p.waitForTimeout(1000);
  const bb = (await bal()).find(q => /butaca/i.test(q[0])); console.log('butaca', bb); if (bb) { await mirarA(p, bb[1], bb[2], bb[3], 700); await gatillo(p); } else await tecla(p, 'KeyF');
  ok(await hasta(p, () => Malkevnia.player.seated, 4000), 'sentado en la butaca'); await p.waitForTimeout(1500);
  const e = await estado(p); ok(Math.abs(e.y - (await p.evaluate(() => Malkevnia.player.eye))) < 0.12, 'ojos a la altura de la butaca', [e.y, await p.evaluate(() => Malkevnia.player.eye)]);
  await p.evaluate(() => { __demo.emu.estado.yaw = 0; }); const sc = await p.evaluate(() => { const c = Malkevnia.modules.cine.screen?.center; return c ? [c.x, c.y, c.z] : null; }); if (sc) await mirarA(p, ...sc, 900); await foto(p, 'n6-butaca'); console.log('balizas sentado', JSON.stringify(await bal()));
  const lv = (await bal()).find(q => q[0] === 'Levantarse'); if (lv) { await mirarA(p, lv[1], lv[2], lv[3], 900); await foto(p, 'n6-levantarse'); console.log(await apunta(p)); }
  await tecla(p, 'KeyW', 500); await p.waitForTimeout(900); ok(await p.evaluate(() => !Malkevnia.player.seated), 'andar te levanta', await estado(p));
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

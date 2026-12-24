// ayuda de la primera vez, lista de salas, manos sin mandos (pellizco), menú de la muñeca y hablar apuntando al cuerpo
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, tecla, boton } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560, ayuda: true }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'crew', 'teleport', 'room', 'item']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  ok(await hasta(p, () => __demo.vr.panelOpen, 15000), 'ayuda de la primera vez', await panel(p)); await p.waitForTimeout(400); await foto(p, 'n9-ayuda'); await pulsarEnPanel(p, 'cerrar');
  // hablar con Vega apuntando a la barriga
  const v = await p.evaluate(() => { const i = __nave.interact.find(i => i.tripulante === 'vega'); for (const q of [1.3, 1.6, 1.0]) for (let a = 0; a < 6.28; a += .4) { const x = i.x + Math.sin(a) * q, z = i.z + Math.cos(a) * q; if (!__nave.hits(x, z)) { __demo.vr.teleport(x, z, a); return [i.x, 1.15, i.z]; } } return null; }); await p.waitForTimeout(1100);
  for (let k = 0; k < 4; k++) { const q = await p.evaluate(() => { const i = __nave.interact.find(i => i.tripulante === 'vega'); return [i.x, 1.15, i.z]; }); await mirarA(p, ...q, 350); const a = await apunta(p); if (/Vega/.test(a?.label || '')) break; }
  const a = await apunta(p); ok(a?.externo && /Hablar con Vega/.test(a.label), 'se apunta al cuerpo', a); await gatillo(p); ok(await hasta(p, () => __ev.some(e => e[0] === 'crew'), 3000), 'habla'); await p.waitForTimeout(700); await foto(p, 'n9-vega');
  // lista de salas
  await tecla(p, 'KeyR', 300); await p.waitForTimeout(500); await foto(p, 'n9-menu'); await boton(p, 'menu', 'tab:ir'); await p.waitForTimeout(300); await foto(p, 'n9-salas');
  const id = await p.evaluate(() => __demo.vr._interno.menu.botones.find(b => b.destino?.id === 'juegos')?.id); await boton(p, 'menu', id); ok(await hasta(p, () => __ev.some(e => e[0] === 'teleport' && e[1].id === 'juegos'), 3000), 'ir a la sala de juegos'); await p.waitForTimeout(1300);
  // manos
  await p.evaluate(() => { __demo.emu.manos = true; }); await p.waitForTimeout(900);
  const k = await p.evaluate(() => { const g = Malkevnia.modules.kallax.group; return { x: g.position.x, z: g.position.z }; }); await p.evaluate(([x, z]) => __demo.vr.teleport(x, z - 1.4, Math.PI), [k.x - 0.5, k.z]); await p.waitForTimeout(1000);
  let c = null; for (const y of [1.0, 1.25, 1.4]) { await mirarA(p, k.x - 0.6, y, k.z, 700); c = await apunta(p); if (c?.externo) break; } console.log('mano apunta', c);
  await gatillo(p, 220); await p.waitForTimeout(1700); const q = await panel(p); ok(q?.cierre === 'DEVOLVER', 'coger una caja pellizcando', q?.titulo); await p.evaluate(() => { __demo.emu.estado.pitch -= .2; }); await p.waitForTimeout(500); await foto(p, 'n9-mano');
  await pulsarEnPanel(p, 'cerrar'); await p.waitForTimeout(900); await p.evaluate(() => { __demo.emu.estado.reloj = true; __demo.emu.estado.pitch = -.2; }); await p.waitForTimeout(1200); ok(await p.evaluate(() => __demo.vr._interno.muneca.mesh.visible), 'menú de la muñeca'); await foto(p, 'n9-muneca');
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

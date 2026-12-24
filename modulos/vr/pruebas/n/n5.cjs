// bitácora: apuntar a un holopanel, leer la entrada dentro del casco, siguiente, cerrar; y pasar de página
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'post', 'item', 'read']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  await sala(p, 'bitacora'); console.log(await estado(p));
  const w = await p.evaluate(() => { const w = Malkevnia.modules.bitacora.wall, g = w.group; g.updateWorldMatrix(true, true); return { x: g.position.x, y: g.position.y, z: g.position.z, page: w.page, pages: w.pages }; }); console.log(w);
  await foto(p, 'n5-sala');
  await p.evaluate(([x, z]) => __demo.vr.teleport(x, z, 0), [w.x, w.z]); await p.waitForTimeout(1000);
  console.log('balizas', JSON.stringify(await p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.userData.item).map(b => [b.userData.item.label, +b.userData.alfa.toFixed(2)])))); await foto(p, 'n5-arco');
  const e = await estado(p); let a = null; for (const yaw of [0, 0.35, -0.35, 0.7]) { await mirarA(p, e.x - Math.sin(e.yaw + yaw) * 3, 1.6, e.z - Math.cos(e.yaw + yaw) * 3, 700); a = await apunta(p); if (a?.externo) break; }
  ok(a?.externo && /^Leer «/.test(a.label), 'el rayo elige una entrada', a); await foto(p, 'n5-apunta');
  await gatillo(p); await p.waitForTimeout(1500); const q = await panel(p);
  ok(q?.lienzo === 'lector' && q.texto.length > 200, 'se lee dentro del casco', q && { ...q, texto: q.texto.slice(0, 300) + '…', largo: q.texto.length }); await foto(p, 'n5-lector');
  if (q?.paginas > 1) { await pulsarEnPanel(p, 'next'); ok(await p.evaluate(() => __demo.vr._interno.panelAbierto.pagina === 1), 'pasar de página del texto'); }
  const i = q.botones.indexOf('Entrada siguiente'); if (i >= 0) { await pulsarEnPanel(p, 'x' + i); await p.waitForTimeout(900); const q2 = await panel(p); ok(q2 && q2.titulo !== q.titulo, 'entrada siguiente', q2?.titulo); }
  await pulsarEnPanel(p, 'cerrar'); await p.waitForTimeout(700); ok(!(await panel(p)) && await p.evaluate(() => !Malkevnia.modules.bitacora.reader.isOpen), 'cerrada');
  // pasar de página en el arco con las balizas
  const bz = await p.evaluate(() => { const b = __demo.vr._interno.balizas.find(b => /antiguas/.test(b.userData.item?.label || '')); return b ? b.position.toArray() : null; }); console.log('baliza', bz);
  if (bz) { await mirarA(p, ...bz, 800); console.log(await apunta(p)); await foto(p, 'n5-pagina'); await gatillo(p); await p.waitForTimeout(1300); ok(await p.evaluate(pg => Malkevnia.modules.bitacora.wall.page === pg + 1, w.page), 'página del arco', await p.evaluate(() => Malkevnia.modules.bitacora.wall.page)); }
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

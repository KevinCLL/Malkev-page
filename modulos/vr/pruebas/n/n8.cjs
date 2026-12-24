// tripulación: hablar con Vega (bocadillo 3D), acariciar a Sputnik; reactor (panel de la nave); universo: quedarse y salir
const { nave, dentro, ok, fin, foto, hasta, estado, panel, pulsarEnPanel, apunta, mirarA, gatillo, tecla, sala } = require('./nl.cjs');
(async () => {
  const { b, p, errs } = await nave({ ancho: 900, alto: 560 }); await dentro(p);
  await p.evaluate(() => { __demo.emu.estado.ayuda = false; window.__ev = []; for (const n of ['use', 'crew', 'cat', 'mode', 'vr']) addEventListener('malkevnia:' + n, x => __ev.push([n, x.detail])); });
  const junto = async re => { const r = await p.evaluate(s => { const i = __nave.interact.find(i => new RegExp(s, 'i').test(i.label)); if (!i) return null; for (const q of [.6, .8, .95]) for (let a = 0; a < 6.28; a += .4) { const px = i.x + Math.sin(a) * i.r * q, pz = i.z + Math.cos(a) * i.r * q; if (!__nave.hits(px, pz) && Malkevnia.grid[Math.floor(pz / 1.5)]?.[Math.floor(px / 1.5)] === 2) { __demo.vr.teleport(px, pz, a); return { label: i.label, r: i.r, d: +(i.r * q).toFixed(2) }; } } return { label: i.label, sinHueco: true }; }, re); await p.waitForTimeout(1200); return r; };
  const usar = async re => { console.log(JSON.stringify(await junto(re))); let hecho = false;
    for (let k = 0; k < 3 && !hecho; k++) { const q = await p.evaluate(s => { const b = __demo.vr._interno.balizas.find(b => b.userData.item && new RegExp(s, 'i').test(b.userData.item.label)); return b ? b.position.toArray() : null; }, re); if (!q) { await p.waitForTimeout(500); continue; } await mirarA(p, ...q, 500); const a = await apunta(p); if (a && new RegExp(re, 'i').test(a.label)) { await gatillo(p); hecho = true; } }
    if (!hecho) console.log('sin baliza', re, await p.evaluate(() => __demo.vr._interno.balizas.filter(b => b.userData.item).map(b => [b.userData.item.label, +b.userData.alfa.toFixed(2)]))); await p.waitForTimeout(1200); return await panel(p); };
  await usar('Hablar con Vega'); ok(await p.evaluate(() => __ev.some(e => e[0] === 'crew')), 'hablar con Vega'); await foto(p, 'n8-vega');
  await usar('Sputnik'); ok(await p.evaluate(() => __ev.some(e => e[0] === 'cat' || e[1]?.label?.includes('Sputnik'))), 'acariciar a Sputnik'); await foto(p, 'n8-gato');
  let q = await usar('Estado del reactor'); ok(q?.titulo === 'Reactor estable', 'panel de la nave dentro del casco', q?.titulo); await foto(p, 'n8-panel'); if (q) await pulsarEnPanel(p, 'cerrar'); ok(!(await panel(p)) && await p.evaluate(() => document.getElementById('panel').hidden), 'cerrado en los dos sitios');
  q = await usar('Trazar rumbo'); ok(q && /Fuera de la realidad/.test(q.eb), 'el universo avisa antes de salir', q); await foto(p, 'n8-fuera');
  await pulsarEnPanel(p, 'cerrar'); ok((await estado(p)).vr === 'xr' && !(await panel(p)), 'quedarse');
  q = await usar('Trazar rumbo'); await pulsarEnPanel(p, 'x0'); ok(await hasta(p, () => !Malkevnia.vr.active, 6000), 'salir y abrir'); await p.waitForTimeout(2500);
  console.log(await p.evaluate(() => [Malkevnia.modo?.mode, document.getElementById('pause').hidden])); await foto(p, 'n8-universo');
  ok(await p.evaluate(() => /universo/.test(Malkevnia.modo?.mode)), 'el universo se abre en la pantalla');
  console.log('eventos', JSON.stringify(await p.evaluate(() => __ev)));
  await fin(b, errs);
})().catch(e => { console.error('ROTO', e); process.exit(1); });

// En qué se va la memoria de la página: volcado por asignador (memory-infra de Chromium) al embarcar y tras pasear.
//   SALAS=…  VUELTAS=1  N=6 fotogramas en cada sala
module.exports = async ({ page, pasos, seg }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(3);
  const cdp = await page.context().browser().newBrowserCDPSession();
  const volcado = async () => {
    const ev = []; const f = d => ev.push(...d.value); cdp.on('Tracing.dataCollected', f);
    await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], excludedCategories: ['*'], memoryDumpConfig: { triggers: [] } } });
    await cdp.send('Tracing.requestMemoryDump', { levelOfDetail: 'detailed' }).catch(e => console.log('volcado', e.message));
    const fin = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await fin; cdp.off('Tracing.dataCollected', f);
    const proc = {}; for (const e of ev) if (e.ph === 'M' && e.name === 'process_name') proc[e.pid] = e.args.name;
    const out = {}; for (const e of ev) { const a = e.args?.dumps?.allocators; if (!a) continue; const p = (out[proc[e.pid] || e.pid] ||= {}); const t = e.args.dumps.process_totals; if (t) p['(residente)'] = parseInt(t.resident_set_bytes || t.peak_resident_set_bytes || '0', 16);
      for (const [k, v] of Object.entries(a)) { const s = v.attrs?.effective_size || v.attrs?.size; if (!s || s.type !== 'scalar') continue; p[k] = parseInt(s.value, 16); } }
    return out;
  };
  const resumen = (d, prev) => { for (const [p, a] of Object.entries(d)) { if (!/Renderer|GPU/.test(p)) continue; const raices = Object.entries(a).filter(([k]) => k.split('/').length <= 2).sort((x, y) => y[1] - x[1]).slice(0, 22); console.log('  ' + p + ': ' + raices.map(([k, v]) => { const q = prev?.[p]?.[k]; return `${k} ${(v / 1048576).toFixed(0)}${q !== undefined ? ` (${v >= q ? '+' : ''}${((v - q) / 1048576).toFixed(0)})` : ''}`; }).join(' · ')); } };
  const a = await volcado(); console.log(seg(), 'al embarcar'); resumen(a);
  const salas = (process.env.SALAS || 'pasillo,maquinas,recreativa,proyeccion,bitacora,juegos,biblioteca,ordenador,camarote,esclusa,puente').split(',');
  let antes = a;
  for (let v = 0; v < +(process.env.VUELTAS || 1); v++) {
    for (const s of salas) { await page.evaluate(s => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === s).spawn; M.teleport(p.x, p.z, p.yaw); }, s); await pasos(+(process.env.N || 6)); }
    const b = await volcado(); console.log(seg(), `tras la vuelta ${v + 1}`); resumen(b, antes); antes = b;
  }
};

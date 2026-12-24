// Perfil de CPU de unos fotogramas en una sala: qué funciones se llevan el tiempo. SALA=pasillo N=4 [GI=0]
module.exports = async ({ page, pasos }) => {
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  const sala = process.env.SALA || 'pasillo', N = +(process.env.N || 4);
  await page.evaluate(async id => { const M = window.Malkevnia, s = M.layout.rooms.find(r => r.id === id).spawn; M.teleport(s.x, s.z, s.yaw); M.player.pitch = 0; await window.__pasos(6); }, sala);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
  const t0 = Date.now(); await pasos(N); const ms = Date.now() - t0;
  const { profile } = await cdp.send('Profiler.stop');
  const porId = new Map(profile.nodes.map(n => [n.id, n])), propio = new Map(), dt = profile.timeDeltas;
  profile.samples.forEach((id, i) => propio.set(id, (propio.get(id) || 0) + dt[i] / 1000));
  const clave = n => `${n.callFrame.functionName || '(anónima)'} ${n.callFrame.url.split('/').slice(-2).join('/')}:${n.callFrame.lineNumber + 1}`;
  const suma = new Map(); for (const [id, t] of propio) { const k = clave(porId.get(id)); suma.set(k, (suma.get(k) || 0) + t); }
  // tiempo total por función (con lo que llama), sin contar dos veces la recursión
  const padre = new Map(); for (const n of profile.nodes) for (const h of n.children || []) padre.set(h, n.id);
  const total = new Map(); for (const [id, t] of propio) { const vistos = new Set(); for (let p = id; p; p = padre.get(p)) { const k = clave(porId.get(p)); if (!vistos.has(k)) { vistos.add(k); total.set(k, (total.get(k) || 0) + t); } } }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => `   ${(t / N).toFixed(1).padStart(8)} ms  ${k}`).join('\n');
  console.log(`${sala}: ${(ms / N).toFixed(0)} ms por fotograma\n propio:\n${top(suma, 14)}\n con lo que llaman:\n${top(total, 34)}`);
};

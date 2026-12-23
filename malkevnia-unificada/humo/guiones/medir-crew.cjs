// Tiempo por fotograma cerca de cada personaje (para cazar bucles o picos).
module.exports = async ({ page, pasos, espera, seg }) => {
  await pasos(3);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 2000 });
  await page.evaluate(() => { const M = window.Malkevnia; const p = M.tripulacion.personajes[0]; const x = p.x ?? p.root.position.x, z = p.z ?? p.root.position.z; M.teleport(x + 2.2, z, Math.PI / 2); M.player.pitch = -.1; });
  await cdp.send('Profiler.start');
  for (let i = 0; i < 6; i++) { const ms = await page.evaluate(async () => { const t = performance.now(); await window.__pasos(1); return Math.round(performance.now() - t); }); console.log(seg(), 'paso', i, ms, 'ms'); }
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map(); const dt = profile.timeDeltas; const nodo = new Map(profile.nodes.map(n => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = nodo.get(id).callFrame; const k = `${n.functionName || '(anónima)'} ${n.url.split('/').slice(-2).join('/')}:${n.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + dt[i] / 1000); });
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join('\n'));
};

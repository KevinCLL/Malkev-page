// Cuánto procesador gasta cada fotograma a bordo y qué pieza da los picos, sin que cuente la tarjeta gráfica: los dibujos se quedan
// en nada, así que solo se mide el trabajo de la página.   --salas a,b  --cuadros 400
const op = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
module.exports = async ({ page, pasos }) => {
  const n = +op('cuadros', 400), salas = op('ver', 'puente,pasillo,biblioteca,maquinas,camarote,recreativa').split(',');
  await pasos(20);
  const r = await page.evaluate(async ([salas, n]) => {
    const M = window.Malkevnia, P = WebGL2RenderingContext.prototype, nada = () => {}; window.__sinEspera = true;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'clear', 'texSubImage2D', 'texImage2D', 'generateMipmap', 'bufferSubData']) P[k] = nada;
    const real = window.MALKEVNIA_CRONO, res = {}, mc = new MessageChannel(), turno = () => new Promise(r => { mc.port1.onmessage = r; mc.port2.postMessage(0); });
    for (const id of salas) {
      const c = M.rooms[id]; if (!c) { res[id] = 'no está'; continue; } const e = (M.layout?.rooms || []).find(q => q.id === id)?.spawn || { x: c.cx, z: c.cz, yaw: 0 };
      M.teleport(e.x, e.z, e.yaw); for (let i = 0; i < 90; i++) { await window.__pasos(1); await turno(); }
      const t = [], por = new Map(); let mio = [];
      window.MALKEVNIA_CRONO = (q, ms) => { mio.push([q, ms]); };
      for (let i = 0; i < n; i++) { M.player.yaw += .004; mio = []; const a = performance.now(); await window.__pasos(1); t.push(performance.now() - a); for (const [q, ms] of mio) { const k = typeof q === 'function' ? (q.name || String(q).replace(/\s+/g, ' ').slice(0, 90)) : q; const x = por.get(k) || { suma: 0, peor: 0, veces: 0 }; x.suma += ms; x.peor = Math.max(x.peor, ms); if (ms > 2) x.veces++; por.set(k, x); } await turno(); }
      const o = [...t].sort((a, b) => a - b), f = v => +v.toFixed(2);
      res[id] = { media: f(t.reduce((a, b) => a + b, 0) / n), mitad: f(o[n >> 1]), p95: f(o[Math.floor(n * .95)]), p99: f(o[Math.floor(n * .99)]), peor: f(o[n - 1]), picos: t.map((v, i) => [i, f(v)]).filter(q => q[1] > o[n >> 1] * 1.8).slice(0, 24), piezas: [...por].sort((a, b) => b[1].suma - a[1].suma).slice(0, 9).map(([k, v]) => `${f(v.suma / n)} ms (peor ${f(v.peor)}, ${v.veces} de más de 2) ${k}`) };
    }
    window.MALKEVNIA_CRONO = real; return res;
  }, [salas, n]);
  for (const [k, v] of Object.entries(r)) { if (typeof v === 'string') { console.log(k, v); continue; } console.log(`\n${k}: media ${v.media} · mitad ${v.mitad} · p95 ${v.p95} · p99 ${v.p99} · peor ${v.peor} ms\n  picos (fotograma, ms): ${v.picos.map(q => q.join(':')).join(' ')}`); for (const q of v.piezas) console.log('   ', q); }
};

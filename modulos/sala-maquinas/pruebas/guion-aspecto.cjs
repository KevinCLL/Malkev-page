// Aspecto y coste de la sala dentro de la nave unificada. PARTE=0/2 hace la mitad de los sitios.
module.exports = async ({ page, foto, pasos, espera, info, seg }) => {
  const PI = Math.PI, [parte, partes] = (process.env.PARTE || '0/1').split('/').map(Number);
  await page.evaluate(() => window.Malkevnia.preparada); await pasos(2);
  console.log(seg(), 'preparada', JSON.stringify(await page.evaluate(async () => { const M = window.Malkevnia, r = M.reactor; return { prep: await M.preparada, reactor: r && r.VERSION, luz: r?.luz && [+r.luz.intensity.toFixed(2), r.luz.layers.mask], puntos: M.puntos, luces: (M.luces || []).filter(l => l.sala === 'maquinas').map(l => l.tipo + ':' + l.luz.intensity.toFixed(1) + ':' + (l.luz === r?.luz)), vis: M.visibilidad?.resumen() }; })));
  const sitios = [['entrada', 9.3, 12, PI / 2, 0], ['refrigerante', 8.05, 9.45, PI - 0.68, -0.2], ['consola', 3.45, 12, PI / 2, -0.12], ['babor', 8.6, 9.2, 0.45, -0.06], ['popa', 6.5, 21.4, 0.3, -0.02], ['estribor', 8.6, 15, PI - 0.4, -0.05], ['pasillo', 14, 12, PI / 2, 0], ['pasillo-lejos', 24, 12, PI / 2, 0], ['puente', 48, 12, -PI / 2, 0]];
  for (const [n, x, z, yaw, pitch] of sitios.filter((_, i) => i % partes === parte)) {
    await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, [x, z, yaw, pitch]); await pasos(8); await espera(100);
    const i = await info(); await foto('nave-' + n);
    const sin = await page.evaluate(async () => { const M = window.Malkevnia, g = M.reactor.group.children.find(c => c.name === 'sala-maquinas-contenido'), v = g.visible, r = M.renderer.info, d = Object.getOwnPropertyDescriptor(g, 'visible'); Object.defineProperty(g, 'visible', { get: () => false, set() {}, configurable: true }); r.autoReset = false; r.reset(); await window.__pasos(1); r.autoReset = true; const o = { llamadas: r.render.calls, triangulos: r.render.triangles, v }; Object.defineProperty(g, 'visible', { value: v, writable: true, configurable: true, enumerable: true }); return o; });
    console.log('   ', n, JSON.stringify(i), 'de la sala:', i.llamadas - sin.llamadas, 'llamadas', i.triangulos - sin.triangulos, 'tri', 'visible', sin.v, '·', await page.evaluate(() => { const p = document.getElementById('prompt'); return p && !p.hidden ? p.textContent.trim() : '—'; }));
  }
};

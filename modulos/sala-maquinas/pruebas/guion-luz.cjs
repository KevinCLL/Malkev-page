// Vistas de la sala en régimen (hologramas ya encendidos) dentro de la nave. PARTE=0/2 hace la mitad.
module.exports = async ({ page, foto, pasos, seg }) => {
  const PI = Math.PI, [parte, partes] = (process.env.PARTE || '0/1').split('/').map(Number), pre = process.env.PRE || 'luz';
  await page.evaluate(() => window.Malkevnia.preparada);
  const sitios = [['entrada', 9.3, 12, PI / 2, 0.02], ['refrigerante', 8.05, 9.45, PI - 0.68, -0.2], ['consola', 3.45, 12, PI / 2, -0.25], ['babor', 8.6, 9.2, 0.45, -0.06], ['popa', 6.5, 21.4, 0.3, -0.02], ['estribor', 8.6, 15, PI - 0.4, -0.05]];
  await page.evaluate(() => { for (const id of ['hud', 'ayuda', 'hint', 'prompt', 'room']) { const n = document.getElementById(id); if (n) n.style.visibility = 'hidden'; } });
  for (const [n, x, z, yaw, pitch] of sitios.filter((_, i) => i % partes === parte)) {
    await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; for (let i = 0; i < 180; i++) M.reactor.update(1 / 30, M.player); }, [x, z, yaw, pitch]);
    await pasos(+(process.env.CUADROS || 3)); await foto(pre + '-' + n);
  }
  console.log(JSON.stringify(await page.evaluate(() => { const M = window.Malkevnia, r = M.reactor; return { luz: [+r.luz.intensity.toFixed(2), r.luz.layers.mask], prog: M.renderer.info.programs.length, ver: r.VERSION }; })));
};

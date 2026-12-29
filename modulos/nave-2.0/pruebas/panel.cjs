// fotos del panel: antes de entrar nunca y entornado
module.exports = async ({ page, foto, pasos, espera, info }) => {
  const ver = async (n, x, z, yaw, pitch = 0) => { await page.evaluate(([x, z, y, p]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = p; }, [x, z, yaw, pitch]); await pasos(5); await espera(120); await foto(n); const t = await page.evaluate(() => { const p = document.getElementById('prompt'); return p.hidden ? '—' : p.textContent; }); console.log('   ', n, t); };
  const lista = (process.env.VISTAS || 'frente,cerca,popa,suelo,lejos,rendija').split(',');
  const V = { frente: [21.75, 12.5, 0, -0.12], cerca: [21.55, 11.35, 0.1, -0.1], popa: [20.35, 11.35, -1.05, -0.18], suelo: [21.3, 11.7, 0.2, -0.95], lejos: [16.5, 12.0, -1.45, -0.05], proa: [25.5, 12.0, 1.35, -0.05], rendija: [20.75, 11.0, -0.95, -0.05], n8: [42.75, 12.5, 0, -0.1], n10: [32.25, 12.5, 0, -0.1], s11: [30.75, 11.5, Math.PI, -0.1], s13: [23.25, 11.5, Math.PI, -0.1], doce: [23.25, 12.0, 0, -0.1] };
  console.log(JSON.stringify(await info()));
  for (const n of lista) await ver((process.env.PRE || '') + n, ...V[n]);
};

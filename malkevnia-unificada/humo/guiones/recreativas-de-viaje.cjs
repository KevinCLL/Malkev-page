// Salir de viaje nada más embarcar: las recreativas que faltan por crear esperan, y a la vuelta se acaban solas.
//   --antes humo/sondas/ratos-a-mano.js    para que lleguen todas sin hacer
module.exports = async ({ page, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a), hechas = () => ev(() => { const l = window.Malkevnia.extensiones.recreativas?.sala?.maquinas || []; return [l.filter(m => m.juego.preparada).length, l.length]; });
  const antes = await hechas(); await ev(() => { window.Malkevnia.openUniverse(); });
  for (const t = Date.now(); Date.now() - t < 45000 && !(await ev(() => window.Malkevnia.modos.actual === 'universo' && !!document.querySelector('.mk-volver')));) { await pasos(1); await espera(60); }
  const alSalir = await hechas(); await ev(() => window.__soltarRatos?.()); for (let i = 0; i < 20; i++) { await pasos(1); await espera(150); }
  const deViaje = await hechas(); di(alSalir[0] < alSalir[1] && deViaje[0] <= alSalir[0] + 1, 'de viaje no se crean', JSON.stringify({ antes, alSalir, deViaje }));
  await ev(() => document.querySelector('.mk-volver').click());
  for (const t = Date.now(); Date.now() - t < 45000 && !(await ev(() => window.Malkevnia.modos.actual === 'nave'));) { await pasos(1); await espera(60); }
  let fin = await hechas(); for (let i = 0; i < 120 && fin[0] < fin[1]; i++) { await pasos(1); await espera(120); fin = await hechas(); }
  di(fin[1] > 0 && fin[0] === fin[1], 'a la vuelta se acaban', JSON.stringify(fin));
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

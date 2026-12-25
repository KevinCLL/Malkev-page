// Los avisos en pantallas pequeñas: el de logros, los de la nave y los del atlas, que no se pisen ni tapen los títulos.
module.exports = async ({ page, foto, pasos, espera, movil }) => {
  const suf = movil ? '-movil' : ''; let mal = 0; const di = (b, q, x = '') => { if (!b) mal++; console.log(b ? 'ok   ' : 'FALLO', q, x); };
  const caja = s => page.evaluate(s => { const e = [...document.querySelectorAll(s)].find(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), t: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 80) }; }, s);
  const pisa = (a, b) => a && b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (let i = 0; i < 20 && !(await caja('.lg-aviso')); i++) { await pasos(1); await espera(150); }
  await espera(600); await pasos(1); const lg = await caja('.lg-aviso'); await foto('avisos-logro' + suf);
  const [ancho, alto] = await page.evaluate(() => [innerWidth, innerHeight]), chica = ancho <= 640 || alto <= 480;
  di(lg && (!chica || lg.h <= 46), 'aviso de logro', JSON.stringify(lg));
  const mini = await caja('#mini'); di(!movil || !chica || !mini, 'el plano pequeño, plegado en el móvil', JSON.stringify(mini));
  await page.evaluate(() => { window.Malkevnia.hud.toast('anotado en el diario', { titulo: 'La sala del Capitán' }); }); await espera(500); await foto('avisos-nave' + suf);
  await page.evaluate(() => window.Malkevnia.bus.emit('destino', { modo: 'atlas' }));
  for (let i = 0; i < 200 && !(await caja('.mx-visor:not(.mx-ensayo) .mx-aviso:not([hidden])')); i++) { await pasos(1); await espera(100); }
  await page.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.opacity = 0; window.Malkevnia.hud.toast('anotado en el diario', { titulo: 'Atlas' }); }); await espera(700);
  const a = await caja('.mx-visor:not(.mx-ensayo) .mx-aviso:not([hidden])'), t = await caja('.mk-toast'); di(!pisa(a, t), 'el aviso de la nave no tapa la ayuda del atlas', JSON.stringify({ a, t }));
  await foto('avisos-atlas' + suf);
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

// Entra en un modo a pantalla completa, lo deja correr, hace fotos y comprueba que se vuelve a la nave sin restos.
//   MODO=superficie|atlas|paseo|universo|sistema|vuelo   ID=<semilla o planeta>   N=<fotogramas dentro>   ESC=1 sale con Esc
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  const modo = process.env.MODO || 'superficie', id = process.env.ID || null, n = +(process.env.N || 6), suf = movil ? '-movil' : '';
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  const estado = () => ev(() => { const M = window.Malkevnia; return { modo: M.modos.actual, inst: !!M.modos.instancia, fondo: document.querySelectorAll('.mk-modo').length, uni: !!document.querySelector('#uniWrap'), lienzos: document.querySelectorAll('canvas').length }; });
  await pasos(2); const antes = await estado();
  // con --antes humo/sondas/gl-arranque.js cuenta también lo que se compila por el camino: en Windows cada uno de la nave es una espera
  const nuevos = async cuando => { const l = await ev(() => window.__glArr ? window.__glArr.enlaces.splice(0) : null); if (l) { const s = {}; for (const x of l) { const k = `${x.l ? 'otro lienzo' : 'NAVE'} · ${x.nombre || '(sin nombre)'} · ${x.luces} luces · ${x.pistas}`; s[k] = (s[k] || 0) + 1; } console.log(`     sombreadores ${cuando}: ${l.length}`); for (const [k, n] of Object.entries(s).sort((a, b) => b[1] - a[1])) if (k[0] === 'N' || process.env.TODOS) console.log(`        ×${n} ${k}`); } };
  await nuevos('hasta embarcar');
  await ev(([modo, id]) => {
    const M = window.Malkevnia; window.__modeready = null; M.bus.on('modeready', d => { window.__modeready = d.mode; });
    if (modo === 'universo') M.openUniverse(id || undefined);
    else if (!location.hash) M.bus.emit('destino', { modo, id });   // con enlace directo (#modo=vuelo) ya se está abriendo solo
  }, [modo, id]);
  let listo = false; const t0 = Date.now();
  for (let i = 0; i < 400 && Date.now() - t0 < +(process.env.TOPE || 90) * 1000; i++) { await pasos(1); await espera(120); if (await ev(m => window.__modeready === m || (window.Malkevnia.modos.actual === m && !!window.Malkevnia.modos.instancia), modo)) { listo = true; break; } }
  di(listo, `«${modo}» se abre`, `${((Date.now() - t0) / 1000).toFixed(1)} s ` + JSON.stringify(await estado()));
  await ev(() => { const f = document.getElementById('fade'); if (f) f.style.opacity = 0; });
  for (let k = 0; k < n; k++) { await pasos(1); await espera(60); }
  await foto(`modo-${modo}${suf}`);
  await nuevos('al entrar');
  const pistas = await ev(() => [...document.querySelectorAll('.mk-modo, #uniWrap')].map(w => (w.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 600)));
  console.log('     textos:', JSON.stringify(pistas));
  // salir: el botón de volver del modo, o Esc
  if (process.env.ESC) await page.keyboard.press('Escape');
  const boton = await ev(() => { const b = [...document.querySelectorAll('.mk-volver')].find(b => b.getClientRects().length) || document.querySelector('#uniWrap [data-a="exit"], #uniWrap [data-k="exit"]') || [...document.querySelectorAll('.mk-modo button, #uniWrap button, body > div button')].filter(b => b.getClientRects().length && /volver a la nave|volver al puente/i.test(b.textContent + (b.getAttribute('aria-label') || '')))[0]; if (b) b.click(); return b ? b.textContent.trim() || b.getAttribute('aria-label') : null; });
  const t1 = Date.now(); let fuera = false;
  for (let i = 0; i < 300 && Date.now() - t1 < 30000; i++) { await pasos(1); await espera(100); if ((await estado()).modo === 'nave') { fuera = true; break; } }
  await pasos(3); await espera(900); await pasos(2); const despues = await estado();
  di(fuera, 'se vuelve a la nave', `${boton} · ${((Date.now() - t1) / 1000).toFixed(1)} s ` + JSON.stringify(despues));
  di(despues.fondo === 0 && !despues.uni && despues.lienzos <= antes.lienzos + 1, 'no deja restos', JSON.stringify({ antes, despues }));
  await foto(`modo-${modo}${suf}-vuelta`);
  await nuevos('al volver');
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

// Un aviso de logro que ya está puesto cuando el capitán se sienta a la terminal del camarote: la pista de arriba, con su botón SALIR, no puede
// quedar debajo. Lo mismo al sentarse a leer y al asomarse al ojo de buey.
module.exports = async ({ page, foto, pasos, espera }) => {
  let mal = 0; const ev = (f, a) => page.evaluate(f, a);
  const cajas = () => ev(() => {
    const R = e => { if (!e?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
    return { aviso: R(document.querySelector('.lg-aviso')), pista: R(document.querySelector('.cmr-pista')), texto: document.querySelector('.cmr-pista')?.innerText.replace(/\s+/g, ' ').slice(0, 70) };
  });
  const cam = que => ev(que => { const c = window.Malkevnia.extensiones.camarote.camarote; return { usado: que ? c.interact(que) : null, modo: c.modo, ocupado: c.ocupado }; }, que);
  const hasta = async (f, n = 200) => { for (let i = 0; i < n; i++) { if (await f()) return true; await pasos(1); await espera(40); } return false; };
  const pisa = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  // sin dibujar la escena, los fotogramas van deprisa y el viaje de la cámara cabe en lo que dura un aviso
  const dibuja = si => ev(si => { const r = window.Malkevnia.renderer; window.__dibuja ??= r.render; r.render = si ? window.__dibuja : () => {}; }, si);
  await ev(() => window.Malkevnia.irASala('camarote')); await espera(700); await pasos(4);
  for (const que of (process.env.QUE || 'terminal,butaca,ojo').split(',')) {
    await dibuja(false); await hasta(() => ev(() => !document.querySelector('.lg-aviso')));     // que no quede ninguno de antes
    await ev(() => window.Malkevnia.logros.toast({ titulo: 'Toma de guardia', texto: 'Embarca en La Malkevnia.' })); await espera(300); await hasta(async () => !!(await cajas()).aviso, 40);   // con la máquina ocupada tarda más en asomar
    const antes = await cajas(), u = await cam(que); let peor = '', c = null, juntos = 0;
    for (let i = 0; i < 90; i++) {                                                          // el aviso dura de 3 a 6 s: se mira mientras estén los dos
      await pasos(1); await espera(40); const b = await cajas(); if (!b.aviso) break;
      if (b.pista) { c = b; juntos++; if (pisa(b.aviso, b.pista)) { peor = `se pisan ${JSON.stringify(b)}`; if (juntos > 6) break; } else if (juntos > 6) break; }
    }
    const bien = u.usado && juntos > 3 && !pisa(c.aviso, c.pista); if (!bien) mal++;
    console.log(bien ? 'ok   ' : 'FALLO', que, JSON.stringify({ antes: antes.aviso, ...c, juntos, ...u }), bien && peor ? 'al salir se tocaron un momento' : peor); await dibuja(true); await pasos(1); await foto('avisos-' + que); await dibuja(false);
    if ((await cam()).ocupado) await cam('salir'); await hasta(async () => !(await cam()).ocupado);
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

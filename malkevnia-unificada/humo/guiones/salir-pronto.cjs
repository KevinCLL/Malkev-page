// Irse de un viaje mientras todavía se prepara: ni panel de fallo, ni restos, ni nada dibujando detrás de la nave.
//   MODOS=universo,vuelo,superficie:gelida   TRAS=150,900 (ms desde que se abre)
module.exports = async ({ page, pasos, espera }) => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  await ev(() => {
    const P = WebGL2RenderingContext.prototype, nave = window.Malkevnia.renderer.getContext(); window.__otros = 0; window.__quien = null;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = P[k]; P[k] = function (...a) {
      if (this !== nave) { window.__otros++; if (window.__quien) { const l = new Error().stack.split('\n').slice(2, 12).map(x => x.trim().replace(/\(?https?:\/\/[^/]+\//, '(').slice(3)).filter(x => !/three/.test(x)).slice(0, 4).join(' ← '); window.__quien[l] = (window.__quien[l] || 0) + 1; } }
      return f.apply(this, a);
    }; }
  });
  const correr = async ms => { for (const t = Date.now(); Date.now() - t < ms;) { await pasos(1); await espera(30); } };
  const como = () => ev(() => { const M = window.Malkevnia; return { modo: M.modos.actual, cajas: document.querySelectorAll('.mk-modo, #uniWrap, #surf').length, panel: document.getElementById('panel').hidden ? '' : document.getElementById('panel').innerText.slice(0, 60) }; });
  const modos = (process.env.MODOS || 'universo,vuelo,superficie:gelida,sistema,orbitas,atlas,paseo').split(','), tras = (process.env.TRAS || '150,900').split(',').map(Number);
  for (const x of modos) for (const ms of tras) {
    const [modo, id = null] = x.split(':');
    await ev(([modo, id]) => { const M = window.Malkevnia; if (modo === 'universo') M.openUniverse(id || undefined); else if (modo === 'vuelo') M.ir('modo=vuelo'); else M.bus.emit('destino', { modo, id }); }, [modo, id]);
    await correr(ms); const antes = await como();
    await ev(() => { window.__ida = false; window.Malkevnia.ir('sala=pasillo').then(() => { window.__ida = true; }); });
    for (const t = Date.now(); Date.now() - t < 45000 && !(await ev(() => window.__ida));) await correr(120);
    // lo que estaba a medio preparar acaba y se suelta; si a los 20 s sigue pintando, es que nadie lo ha parado
    for (const t = Date.now(); Date.now() - t < 20000;) { const n = await ev(() => window.__otros); await correr(2000); if (await ev(n => window.__otros === n, n)) break; }
    const n = await ev(() => { window.__quien = {}; return window.__otros; }); await correr(1500); const d = await como(), sigue = await ev(n => window.__otros - n, n), quien = await ev(() => { const q = window.__quien; window.__quien = null; return q; });
    di(d.modo === 'nave' && !d.cajas && !d.panel && !sigue, `${x}, salir a los ${ms} ms`, JSON.stringify({ antes: antes.modo, ...d, sigue, ...(sigue ? { quien } : {}) }));
  }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

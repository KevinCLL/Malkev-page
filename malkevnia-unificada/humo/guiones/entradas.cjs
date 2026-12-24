// La consola del ordenador lista, lee y abre entradas de la bitácora con una dirección que existe.
module.exports = async ({ page, pasos, espera, foto }) => {
  let mal = 0; const di = (b, q, x = '') => { if (!b) mal++; console.log(b ? 'ok   ' : 'FALLO', q, x); };
  const d = await page.evaluate(async () => { const m = await import(new URL('modulos/ordenador-abordo/datos-malkevnia.js', document.baseURI).href), l = m.posts; return { n: l.length, primera: l[0], conExtracto: l.filter(p => p.r?.length > 40).length, rutas: l.every(p => /^\//.test(p.u)) }; });
  di(d.n >= 100 && d.rutas, 'entradas de posts.json con su ruta', JSON.stringify(d).slice(0, 400));
  const u = await page.evaluate(async () => {
    const m = await import(new URL('modulos/ordenador-abordo/ordenador-abordo.js', document.baseURI).href), datos = await import(new URL('modulos/ordenador-abordo/datos-malkevnia.js', document.baseURI).href); let abierta = null;
    const t = m.init(null, { headless: true, width: 512, height: 320, data: datos.default, effects: false, onOpenUrl: x => { abierta = x; } });
    const orden = o => (t.run ? t.run(o) : (t.type(o), t.key({ key: 'Enter', code: 'Enter' }))); for (const o of ['leer zombinoia', 'abrir']) { await orden(o); for (let i = 0; i < 60 && !(o === 'abrir' && abierta); i++) { await window.__pasos(1); await new Promise(r => setTimeout(r, 60)); } }
    return { abierta, api: Object.keys(t) };
  });
  di(/^https:\/\/malkevnia\.com\/blog\/\d{4}\//.test(u.abierta || ''), '«abrir» lleva a la entrada', JSON.stringify(u));
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};

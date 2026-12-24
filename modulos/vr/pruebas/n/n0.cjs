const { nave, dentro, ok, fin, foto, estado } = require('./nl.cjs');
(async () => {
  const t0 = Date.now(), { b, p, errs } = await nave();
  console.log('cargada', Date.now() - t0);
  console.log(await p.evaluate(() => { const X = Malkevnia.extensiones; return { claves: Object.keys(X), vr: X.vr && Object.keys(X.vr) }; }));
  await dentro(p);
  ok(true, 'dentro', await estado(p));
  const f = await p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), off = Malkevnia.onFrame(() => { n++; if (performance.now() - t > 3000) { off(); r(+(n / (performance.now() - t) * 1000).toFixed(1)); } }); }));
  console.log('fps en el emulador', f);
  await foto(p, 'n0-puente');
  await fin(b, errs);
})();

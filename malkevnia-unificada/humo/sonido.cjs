// ¿Suena la nave al embarcar, con las reglas de un navegador de verdad (nada suena sin un gesto), y sin que el clic pare la página?
//   node humo/sonido.cjs http://localhost:8810/index.html
// Tres maneras de llegar: con calma, pulsando antes de que esté lista (embarca sola más tarde) y con la tecla Intro. Dice también lo que
// ocupa el clic, y mira que antes de él no haya ningún contexto en marcha.
const { chromium } = require('playwright'); const url = process.argv[2];
(async () => {
  let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  for (const caso of ['con calma', 'con prisa', 'con Intro']) {
    const b = await chromium.launch({ ignoreDefaultArgs: ['--mute-audio'], args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (/AudioContext/.test(m.text())) err.push('aviso: ' + m.text().slice(0, 90)); });
    await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
    const u = new URL(url); u.searchParams.set('intro', '0'); await p.goto(u.href, { waitUntil: 'load' });
    const estados = () => p.evaluate(() => [...(window.Malkevnia?.audio?.contextos || [])].map(c => c.state).join());
    if (caso !== 'con prisa') { await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(800); }
    else await p.waitForFunction(() => window.Malkevnia?.audio, null, { timeout: 240000 });
    const antes = await estados(); di(!antes.includes('running'), `${caso}: nada suena antes de embarcar`, antes);
    await p.evaluate(() => { const g = document.getElementById('go'); document.addEventListener('click', e => { if (e.target.closest?.('#go')) window.__t0 = performance.now(); }, true); document.addEventListener('click', e => { if (e.target.closest?.('#go')) window.__clic = performance.now() - window.__t0; }); g.focus(); });
    if (caso === 'con Intro') await p.keyboard.press('Enter'); else await p.click('#go');
    await p.waitForFunction(() => window.AudioNave?.getState?.().running, null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const r = await p.evaluate(() => { const a = window.AudioNave.getAnalyser?.(), d = a && new Float32Array(a.fftSize); if (a) a.getFloatTimeDomainData(d); return { marcha: !!window.AudioNave.getState().running, voz: d ? Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length) : 0, clic: Math.round(window.__clic || 0), boton: document.getElementById('sound').textContent }; });
    di(r.marcha && r.voz > 1e-5, `${caso}: suena`, `volumen ${r.voz.toExponential(1)}, el clic ocupa ${r.clic} ms, «${r.boton}»`);
    if (err.length) console.log('     ', [...new Set(err)].join(' | ')); if (err.some(e => !e.startsWith('aviso'))) mal++;
    await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

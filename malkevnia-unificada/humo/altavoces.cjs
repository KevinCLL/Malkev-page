// El primer AudioContext para la página hasta que Chrome tiene en marcha su proceso de sonido, y con la tarjeta compilando son segundos. ¿Espera la
// carga a que lo esté (previo.js lo arranca preguntando qué altavoces hay) o, si no contesta, a que la cola de la tarjeta esté vacía (arranque.js)?
//   node humo/altavoces.cjs http://localhost:8810/index.html
const { chromium } = require('playwright'); const url = process.argv[2];
(async () => {
  let mal = 0; const di = (bien, ...que) => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', ...que); };
  for (const [caso, ms] of [['tal cual', null], ['no contesta', -1], ['falla', 'falla'], ['sin mediaDevices', 'nada']]) {
    const b = await chromium.launch({ ignoreDefaultArgs: ['--mute-audio'], args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(ms => {
      try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ }
      const q = window.__q = {}, md = navigator.mediaDevices, e = md?.enumerateDevices?.bind(md);
      if (ms === 'nada') Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
      else if (md) md.enumerateDevices = () => { const r = ms === 'falla' ? Promise.reject(new Error('no')) : ms ? new Promise(() => {}) : e(); r.then(() => { q.contesta = performance.now(); }, () => {}); return r; };
      const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { q.nace ??= performance.now(); super(...a); } };
    }, ms);
    const u = new URL(url); u.searchParams.set('intro', '0'); await p.goto(u.href, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada);
    const r = await p.evaluate(() => { const s = window.Malkevnia.diagnostico.arranque.find(f => f.fase === 'sombreadores'); return { ...window.__q, sombreadores: s.desde + s.ms }; }), s = v => v === undefined ? '–' : (v / 1000).toFixed(2) + ' s';
    di(!err.length && r.nace > (caso === 'tal cual' ? r.contesta : caso === 'falla' ? 0 : r.sombreadores - 2), `${caso}:`, `Chrome contesta ${s(r.contesta)}, los sombreadores están ${s(r.sombreadores)}, el sonido se crea ${s(r.nace)}`, err.join(' | '));
    await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

// En Windows, crear el primer AudioContext con la tarjeta compilando deja la página parada hasta que la cola se vacía: de 3 a 4 s. ¿Espera la carga a que
// los sombreadores estén (arranque.js, fase «sonido»)? Y también si el navegador no dice qué altavoces hay, que es lo que pregunta previo.js.
//   node humo/altavoces.cjs http://localhost:8810/index.html
const { chromium } = require('playwright'); const url = process.argv[2];
(async () => {
  let mal = 0; const di = (bien, ...que) => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', ...que); };
  for (const caso of ['tal cual', 'no contesta', 'falla', 'sin mediaDevices']) {
    const b = await chromium.launch({ ignoreDefaultArgs: ['--mute-audio'], args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(caso => {
      try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ }
      if (caso === 'sin mediaDevices') Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
      else if (caso !== 'tal cual') navigator.mediaDevices.enumerateDevices = () => (caso === 'falla' ? Promise.reject(new Error('no')) : new Promise(() => {}));
      const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { window.__nace ??= performance.now(); super(...a); } };
    }, caso);
    const u = new URL(url); u.searchParams.set('intro', '0'); await p.goto(u.href, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada);
    const r = await p.evaluate(() => { const f = n => { const x = window.Malkevnia.diagnostico.arranque.find(f => f.fase === n); return x && x.desde + x.ms; }; return { nace: window.__nace, sombreadores: f('sombreadores'), sonido: f('sonido') }; }), s = v => (v === undefined ? '–' : (v / 1000).toFixed(2) + ' s');
    di(!err.length && r.nace > r.sombreadores - 2 && r.sonido > r.nace, `${caso}:`, `los sombreadores están a los ${s(r.sombreadores)}, el sonido se crea a los ${s(r.nace)} y está a los ${s(r.sonido)}`, err.join(' | '));
    await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

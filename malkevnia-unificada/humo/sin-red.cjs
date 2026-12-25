// La nave, sin nada de fuera: ningún otro servidor contesta (ni el de Three, ni las letras de Google, ni las fotos de la bitácora). Tiene que arrancar,
// embarcar y abrir los ocho viajes. Con Three pedido a jsDelivr, como hasta la 1.9.7, se quedaba para siempre en «Encendiendo sistemas de a bordo…».
//   node humo/sin-red.cjs http://localhost:8810/index.html [enlace…]
const { chromium } = require('playwright'); const [url, ...enlaces] = process.argv.slice(2);
(async () => {
  let mal = 0; const dice = (bien, que) => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que); };
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = [], fuera = new Set();
  p.on('pageerror', e => err.push(e.message.slice(0, 200)));
  await p.context().route(u => /^http/.test(u.protocol) && u.host !== new URL(url).host, r => { fuera.add(new URL(r.request().url()).host); return r.abort('namenotresolved'); });
  await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
  const u = new URL(url); u.searchParams.set('intro', '0'); await p.goto(u.href, { waitUntil: 'commit' });
  const lista = await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 90000 }).then(() => p.evaluate(() => window.Malkevnia.preparada.then(() => true)), () => false); dice(lista, 'arranca');
  if (lista) {
    await p.evaluate(() => document.getElementById('go').click()); dice(await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 60000 }).then(() => true, () => false), 'embarca');
    for (const e of enlaces.length ? enlaces : ['universo-izaro', 'vuelo', 'sistema', 'orbitas', 'atlas', 'paseo', 'superficie', 'museo-thalassa']) dice(await p.evaluate(e => new Promise(fin => {
      addEventListener('malkevnia:modeready', () => fin(true), { once: true }); setTimeout(() => fin(false), 60000); Promise.resolve(window.Malkevnia.ir(e)).catch(() => fin(false));
    }), e), `abre ${e}`);
  }
  dice(!err.length, `sin errores ${err.slice(0, 3).join(' | ')}`); console.log('      ha pedido algo, sin respuesta, a:', [...fuera].join(', ') || 'nadie');
  await b.close(); console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

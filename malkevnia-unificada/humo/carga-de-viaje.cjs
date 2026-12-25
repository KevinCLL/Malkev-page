// La pantalla de carga de un viaje («Izaro»…) sale si tarda en abrirse, y se queda hasta que se abre. Cuánto espera depende de lo que tardó ese viaje la
// última vez (`retardoDe`, en modulos/intro/montaje.js). No puede verse un momento entre dos negros: en la 1.9.4 salía 0,12 s en la primera visita. Embarca con un destino y apunta en cada fotograma qué tapa la pantalla.
//   node humo/carga-de-viaje.cjs http://localhost:8810/index.html [enlace] [espera en ms de la pantalla de carga…]   (VER=1 lo escribe todo)
// Con esperas de 300 y 9000 ms se prueban los dos casos en cualquier máquina: que salga siempre y que no llegue a salir.
const { chromium } = require('playwright'); const [url, enlace = 'universo-izaro', ...esperas] = process.argv.slice(2);
(async () => {
  let mal = 0;
  for (const ms of esperas.length ? esperas : ['1400', '300', '9000']) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(), err = []; p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
    await p.route(/modulos\/intro\/montaje\.js/, async r => { const x = await r.fetch(), t = await x.text(); if (!t.includes('retardo: retardoDe(modo)')) err.push('la espera de la pantalla de carga ya no se escribe «retardo: retardoDe(modo)»'); r.fulfill({ response: x, body: t.replace('retardo: retardoDe(modo)', 'retardo: ' + ms) }); });
    const u = new URL(url); u.searchParams.set('intro', '0'); u.hash = enlace; await p.goto(u.href, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(1500);
    const tramos = await p.evaluate(() => new Promise(fin => {
      const l = [], t0 = performance.now(), opaco = e => e ? +getComputedStyle(e).opacity * (getComputedStyle(e).visibility === 'hidden' ? 0 : 1) : 0; let listo = 0;
      window.Malkevnia.bus.on('modeready', () => { listo = performance.now(); });
      const mira = () => {
        const t = performance.now(), carga = opaco(document.querySelector('.mkc')), negro = Math.max(opaco(document.getElementById('fade')), document.documentElement.classList.contains('mk-negro') ? 1 : 0);
        const que = carga > .5 ? 'carga' : negro > .9 ? 'negro' : 'abierto'; if (l.at(-1)?.que !== que) l.push({ que, de: Math.round(t - t0), a: 0 }); l.at(-1).a = Math.round(t - t0);
        if (listo && t - listo > 4000 || t - t0 > 90000) return fin(l); requestAnimationFrame(mira);
      };
      document.getElementById('go').click(); mira();
    }));
    const i = tramos.findIndex(x => x.que === 'carga'), entreNegros = i > 0 && tramos[i - 1].que === 'negro' && tramos[i + 1]?.que === 'negro', veces = tramos.filter(x => x.que === 'carga').length;
    const bien = !entreNegros && veces < 2 && tramos.at(-1).que === 'abierto' && !err.length; if (!bien) mal++;
    console.log(bien ? 'ok   ' : 'FALLO', `${enlace}, a los ${ms} ms:`, tramos.map(x => `${x.que} ${x.de}-${x.a}`).join(' · '), err.slice(0, 2).join(' | ')); await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

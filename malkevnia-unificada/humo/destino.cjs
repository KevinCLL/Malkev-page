// Embarcar con un destino puesto en la dirección (#camarote, #universo-izaro…): negro en el acto y se abre ya en su sitio, sin que se vea antes
// el puente ni se quede la pantalla en negro. Dice cuánto tarda y cuántos milisegundos se ha visto el puente.
//   node humo/destino.cjs http://localhost:8810/index.html [enlace…]
const { chromium } = require('playwright');
const [url, ...pedidos] = process.argv.slice(2), enlaces = pedidos.length ? pedidos : ['camarote', 'universo-izaro', 'museo-thalassa', 'sistema-duna', 'atlas', 'recreativas', 'recreativas-kallax', 'plano'];
(async () => {
  let mal = 0;
  for (const enlace of enlaces) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    try {
      const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
      await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
      const u = new URL(url); u.searchParams.set('intro', '0'); u.hash = enlace; await p.goto(u.href, { waitUntil: 'load' });
      await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(600);
      const l = await p.evaluate(() => new Promise(fin => {
        const M = window.Malkevnia, fade = document.getElementById('fade'), l = [], t0 = performance.now(); let sala = null, llegada = 0;
        addEventListener('malkevnia:room', e => { sala = e.detail?.id ?? e.detail?.room?.id ?? sala; });
        const mira = () => {
          const t = performance.now() - t0, negro = +getComputedStyle(fade).opacity > .97, modo = M.modos.actual, en = modo !== 'nave' ? modo : document.querySelector('.mn-grande,[data-plano]') ? 'plano' : M.player.seated ? 'sentado' : sala;
          l.push([Math.round(t), negro, en, M.player.x.toFixed(1)]);
          if (!negro && l.length > 3 && l.at(-2)[1] && !llegada) llegada = t;
          if (t > 45000 || (llegada && t - llegada > 2500)) return fin(l); requestAnimationFrame(mira);
        };
        document.getElementById('go').click(); requestAnimationFrame(mira);
      }));
      // el primer negro, el puente a la vista antes de él y cuándo se quita
      const n = l.findIndex(x => x[1]), claro = n < 0 ? -1 : l.findIndex((x, i) => i > n && !x[1]), puente = n < 0 ? 0 : l[n][0] - (n ? l[0][0] : l[n][0]), fin = l.at(-1);
      const bien = !errores.length && (enlace === 'plano' || (n >= 0 && puente < 60 && claro > 0)); if (!bien) mal++;
      console.log(bien ? 'ok   ' : 'FALLO', enlace.padEnd(20), `negro a los ${n < 0 ? '—' : l[n][0]} ms, puente a la vista ${puente} ms, abierto a los ${claro < 0 ? '—' : l[claro][0]} ms, acaba en ${fin[2]} (x ${fin[3]})`, errores.slice(0, 2).join(' | '));
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/destino-${enlace}.png` });
    } catch (e) { mal++; console.log('FALLO', enlace, e.message.slice(0, 200)); } finally { await b.close(); }
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

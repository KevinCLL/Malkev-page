// Embarcar con un destino puesto en la dirección (#camarote, #universo-izaro…): negro en el acto y se abre ya en su sitio, sin que se vea antes
// el puente ni se quede la pantalla en negro. Dice cuánto tarda y cuántos milisegundos se ha visto el puente.
//   node humo/destino.cjs http://localhost:8810/index.html [enlace…]
//   CINE=1    con la cinemática por delante, saltándola a los pocos segundos: los viajes se abren al acabar, y a las salas se llega por detrás
//   PIDE='#camarote'   con CINE=1, lo que pide la web mientras se ve la cinemática: gana lo último
const { chromium } = require('playwright');
const [url, ...pedidos] = process.argv.slice(2), enlaces = pedidos.length ? pedidos : ['camarote', 'universo-izaro', 'museo-thalassa', 'sistema-duna', 'atlas', 'recreativas', 'recreativas-kallax', 'plano'];
const CINE = !!process.env.CINE, PIDE = process.env.PIDE;
const SALAS = ['pasillo', 'maquinas', 'recreativa', 'proyeccion', 'bitacora', 'camarote', 'juegos', 'biblioteca', 'ordenador', 'esclusa', 'puente'];
const SITIO = { ...Object.fromEntries(SALAS.map(s => [s, s])), 'universo-izaro': 'universo', 'museo-thalassa': 'superficie', 'sistema-duna': 'sistema', atlas: 'atlas', vuelo: 'vuelo', paseo: 'paseo', recreativas: 'recreativa', 'recreativas-kallax': 'sentado', plano: 'plano' };
(async () => {
  let mal = 0;
  for (const enlace of enlaces) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    try {
      const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage(), errores = []; p.on('pageerror', e => errores.push(e.message));
      await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
      const u = new URL(url); u.searchParams.set('intro', CINE ? '1' : '0'); u.hash = enlace; await p.goto(u.href, { waitUntil: 'load' });
      await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(600);
      if (CINE) {
        await p.waitForFunction(() => performance.getEntriesByName('malkevnia:intro-lista').length, null, { timeout: 120000 });
        await p.click('#go'); await p.waitForTimeout(4000);
        if (await p.evaluate(() => window.Malkevnia.modos.actual) !== 'intro') throw new Error('no ha salido la cinemática');
      }
      const l = await p.evaluate(([cine, pide]) => new Promise(fin => {
        const M = window.Malkevnia, fade = document.getElementById('fade'), l = [], t0 = performance.now(); let sala = M.lastRoom?.id ?? null, llegada = 0;
        addEventListener('malkevnia:room', e => { sala = e.detail?.id ?? e.detail?.room?.id ?? sala; });
        const mira = () => {
          const t = performance.now() - t0, negro = +getComputedStyle(fade).opacity > .97, modo = M.modos.actual, en = modo !== 'nave' ? modo : document.querySelector('.mn--expanded') ? 'plano' : M.player.seated ? 'sentado' : sala;
          l.push([Math.round(t), negro, en, M.player.x.toFixed(1), M.player.eye ?? null]);
          if (cine ? !negro && modo !== 'intro' : !negro && l.length > 3 && l.at(-2)[1]) llegada ||= t; else if (negro) llegada = 0;
          if (t > 60000 || (llegada && t - llegada > 2500)) return fin(l); requestAnimationFrame(mira);
        };
        if (!cine) document.getElementById('go').click(); else if (pide) M.ir(pide); else dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        requestAnimationFrame(mira);
      }), [CINE, PIDE]);
      // el primer negro, el puente a la vista antes de él y cuándo se quita. Con la cinemática se cuenta desde que ella devuelve la nave
      const desde = CINE ? l.findIndex(x => x[2] !== 'intro') : 0, n = l.findIndex((x, i) => i >= desde && x[1]), claro = n < 0 ? -1 : l.findIndex((x, i) => i > n && !x[1]);
      const puente = n < 0 ? 0 : l[n][0] - (n > desde ? l[desde][0] : l[n][0]), fin = l.at(-1), sitio = SITIO[(PIDE || enlace).replace('#', '')], sinNegro = enlace === 'plano' || (CINE && !PIDE && SALAS.includes(enlace));
      // ha ido a otro sitio que el que se pide, o la cámara se ha quedado en el techo del puente
      const otro = sitio && fin[2] !== sitio ? ` y tenía que ser ${sitio}` : '', techo = fin[4] != null && fin[4] > 2 ? ' con la cámara en el techo' : '';
      const bien = !errores.length && !otro && !techo && (sinNegro || (n >= 0 && puente < 60 && claro > 0)); if (!bien) mal++;
      console.log(bien ? 'ok   ' : 'FALLO', enlace.padEnd(20), `negro a los ${n < 0 ? '—' : l[n][0]} ms, puente a la vista ${puente} ms, abierto a los ${claro < 0 ? '—' : l[claro][0]} ms, acaba en ${fin[2]} (x ${fin[3]})${otro}${techo}`, errores.slice(0, 2).join(' | '));
      if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/destino-${enlace}.png` });
      // ya a bordo, un enlace que no existe no puede dejar la pantalla en negro: se queda donde está
      if (enlace === 'plano') {
        const l = await p.evaluate(async () => { const M = window.Malkevnia, l = []; for (const e of ['no-existe', 'superficie=gelida', 'sala=desvan']) { await M.ir(e); await new Promise(r => setTimeout(r, 900)); l.push([e, document.documentElement.classList.contains('mk-negro') || +getComputedStyle(document.getElementById('fade')).opacity > .05]); } return l; });
        const negros = l.filter(x => x[1]).map(x => x[0]); if (negros.length) mal++; console.log(negros.length ? 'FALLO' : 'ok   ', 'enlaces que no existen'.padEnd(20), negros.length ? `en negro con ${negros.join(', ')}` : 'se queda donde está');
      }
    } catch (e) { mal++; console.log('FALLO', enlace, e.message.slice(0, 200)); } finally { await b.close(); }
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

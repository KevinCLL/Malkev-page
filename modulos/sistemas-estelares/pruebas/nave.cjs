// node nave.cjs consola|enlace|cruce: prueba en la nave unificada real (PUERTO=8932): consola del puente, abrir, recargar, Esc x2, volver, enlace profundo; con `cruce`, además, dos agujeros de gusano seguidos desde Ítaca y unos viajes por semilla (VIAJES=margarita,crisol), y cuánto se para la página (SEG=3: cuánto se mira antes y después)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const T3 = path.join(__dirname, 'node_modules/three');
const modo = process.argv[2] || 'consola';
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 800, height: 480 } });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const logs = []; page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text().slice(0, 240)); }); page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  // sin el ratón cogido: Chromium sin ventana inventa entonces miles de movimientos por segundo y la nave va a la quinta parte
  await page.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('sin candado')); window.__ev = []; for (const n of ['mode', 'modeready', 'loaded', 'start']) addEventListener('malkevnia:' + n, (e) => __ev.push([n, e.detail?.mode ?? null, e.detail?.id ?? null, e.detail?.prev ?? null, n === 'loaded' ? JSON.stringify(e.detail) : !!e.detail?.instancia?.scene])); });
  const t0 = Date.now(); const T = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
  await page.goto('http://localhost:' + (process.env.PUERTO || 8932) + '/index.html?intro=0' + (modo === 'enlace' ? '#sistema-crisol' : modo === 'cruce' ? '#sistema-itaca' : ''));
  await page.waitForFunction(() => __ev.some((e) => e[0] === 'loaded'), null, { timeout: 80000 });
  console.log(T(), 'cargada', (await page.evaluate(() => __ev.find((e) => e[0] === 'loaded')[4])).slice(0, 700));
  console.log(T(), 'consola', JSON.stringify(await page.evaluate(() => { const c = Malkevnia.sistemasEstelares?.consola; return { api: !!Malkevnia.sistemasEstelares, c: c && { x: c.x, z: c.z }, ints: __nave.interact.filter((i) => i.x > 54).map((i) => [typeof i.label === 'string' ? i.label : 'fn', +i.x.toFixed(1), +i.z.toFixed(1), i.r]) }; })));
  await page.evaluate(() => document.getElementById('go').click());
  await page.waitForFunction(() => __ev.some((e) => e[0] === 'start'), null, { timeout: 20000 });
  if (modo === 'consola') {
    await page.evaluate(() => Malkevnia.teleport(61.2, 16.9, -Math.PI / 2 + 0.15)); await page.waitForTimeout(2500);
    await (process.env.FOTO === '0' ? Promise.reject() : page.screenshot({ path: 'nave-consola.png', timeout: 25000 })).then(() => console.log(T(), 'captura de la consola'), () => console.log(T(), 'sin captura del puente: el navegador de pruebas va muy lento'));
    await page.evaluate(() => { Malkevnia.teleport(62.6, 16.4, -Math.PI / 2); }); await page.waitForTimeout(700);
    console.log(T(), 'aviso', await page.evaluate(() => document.getElementById('prompt')?.textContent));
    await page.evaluate(() => { window.__p = __nave.interact.find((i) => /Cartograf/.test(i.label)).run(); __p?.then?.(() => { window.__vuelto = true; }); });
  }
  await page.waitForSelector('.mkv-carto canvas', { timeout: 60000 }); await page.waitForTimeout(3000);
  console.log(T(), 'abierto', JSON.stringify(await page.evaluate(() => ({ seed: Malkevnia.sistemasEstelares.visor?.sistema?.spec.seed, modo: Malkevnia.modos?.actual, ev: __ev.filter((e) => e[0].startsWith('mode')), frames: Malkevnia.renderer.info.render.frame, botones: document.querySelectorAll('.mk-salir').length, exit: !document.querySelector('.mkv-carto [data-act="exit"]').hidden }))));
  if (modo === 'cruce') {
    await page.evaluate(() => {
      const pausa = window.__pausa = (n) => new Promise((r) => setTimeout(r, n)); window.__carto = () => Malkevnia.sistemasEstelares.visor;
      window.__quieto = async () => { const v = __carto(); while (v.root.classList.contains('saltando') || !v.sistema.time) await pausa(20); };
      // lo que la página pasa parada, y lo que se tarda entre una imagen y la siguiente
      window.__mide = () => {
        const paros = [], fotos = []; let vivo = true, ult = performance.now(), foto = ult; const c = new MessageChannel(); c.port1.onmessage = () => { const t = performance.now(); if (t - ult > 40) paros.push([ult, t - ult]); ult = t; if (vivo) c.port2.postMessage(0); }; c.port2.postMessage(0);
        const raf = (t) => { if (t - foto > 60) fotos.push([foto, t - foto]); foto = t; if (vivo) requestAnimationFrame(raf); }; requestAnimationFrame(raf);
        const lista = (l, a, b) => l.filter(([t, d]) => t + d > a && t < b).map(([t, d]) => `${Math.round(d)}@${Math.round(t - a)}`).join(' ') || 'nada';
        return { dice: (a, b) => `página parada: ${lista(paros, a, b)} · entre imágenes: ${lista(fotos, a, b)}`, fin() { vivo = false; } };
      };
    });
    const SEG = +(process.env.SEG || 3);
    for (let k = 0; k < 2; k++) {
      const r = await page.evaluate(async (seg) => {
        const v = __carto(), pausa = __pausa, de = v.sistema.spec.seed; await __quieto(); await pausa(seg * 1000); const m = __mide();
        const t1 = performance.now(); if (!v.cruzar()) return `${de} no tiene agujero de gusano`; while (v.sistema.spec.seed === de) { await pausa(5); if (performance.now() - t1 > 60000) return 'no llega'; }
        const t2 = performance.now(); while (v.root.classList.contains('velando')) { await pausa(5); if (performance.now() - t2 > 60000) return 'el velo no se quita'; }
        const t3 = performance.now(); await pausa(seg * 1000); m.fin();
        return `de ${de} a ${v.sistema.spec.seed} (${v.sistema.spec.nombre})\n      cae ${Math.round(t2 - t1)} ms · ${m.dice(t1, t2)}\n      el velo, ${Math.round(t3 - t2)} · ${m.dice(t2, t3)}\n      después · ${m.dice(t3, t3 + seg * 1000)}`;
      }, SEG); console.log(T(), 'cruce', r); if (process.env.FOTO !== '0') await page.screenshot({ path: `nave-cruce-${k}.png`, timeout: 60000 }).catch(() => {});
    }
    for (const s of (process.env.VIAJES ?? 'margarita,crisol').split(',').filter(Boolean)) console.log(T(), 'viaje', await page.evaluate(async ([s, seg]) => {
      const v = __carto(), pausa = __pausa, de = v.sistema.spec.seed; await __quieto(); await pausa(seg * 1000); const m = __mide();
      const t1 = performance.now(), campo = v.root.querySelector('.seed input'); campo.value = s; v.root.querySelector('[data-act="go"]').click(); await pausa(1); while (v.sistema.spec.seed === de) { await pausa(5); if (performance.now() - t1 > 60000) return 'no llega'; }
      const t2 = performance.now(); await __quieto(); const t3 = performance.now(); await pausa(seg * 1000); m.fin();
      return `de ${de} a ${s}\n      hasta el cambio ${Math.round(t2 - t1)} ms · ${m.dice(t1, t2)}\n      a oscuras ${Math.round(t3 - t2)} · ${m.dice(t2, t3)}\n      después · ${m.dice(t3, t3 + seg * 1000)}`;
    }, [s, SEG]));
  }
  // Puede quedar trabajo de arranque de la nave: se mira hasta que lleve un segundo quieta
  let f1 = -1, f2 = await page.evaluate(() => Malkevnia.renderer.info.render.frame), v = 0;
  while (f1 !== f2 && v++ < 25) { await page.waitForTimeout(1000); f1 = f2; f2 = await page.evaluate(() => Malkevnia.renderer.info.render.frame); }
  console.log(T(), 'la nave deja de renderizar:', f1 === f2, `(en ${v} s)`);
  await page.screenshot({ path: `nave-${modo}-abierto.png`, timeout: 60000 });
  await page.evaluate(() => { const v = Malkevnia.sistemasEstelares.visor; v.enfocar(v.sistema.spec.planetas[0].id); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log(T(), 'Esc 1 (cierra ficha): abierto =', await page.evaluate(() => Malkevnia.sistemasEstelares.abierto));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('.mkv-carto') && Malkevnia.modos.actual === 'nave', null, { timeout: 20000 }); await page.waitForTimeout(900);
  console.log(T(), 'cerrado', JSON.stringify(await page.evaluate(() => ({ abierto: Malkevnia.sistemasEstelares.abierto, vuelto: window.__vuelto, capas: document.querySelectorAll('.mk-modo').length, ev: __ev.filter((e) => e[0] === 'mode').slice(-1) }))));
  const g1 = await page.evaluate(() => Malkevnia.renderer.info.render.frame); await page.waitForTimeout(900); const g2 = await page.evaluate(() => Malkevnia.renderer.info.render.frame);
  console.log(T(), 'la nave vuelve a renderizar:', g2 > g1);
  if (modo === 'consola') { // reabrir para comprobar que no queda nada colgado
    await page.evaluate(() => dispatchEvent(new CustomEvent('malkevnia:command', { detail: { name: 'sistema', args: ['kepler', '22'] } })));
    await page.waitForSelector('.mkv-carto canvas', { timeout: 30000 }); await page.waitForTimeout(1200);
    console.log(T(), 'orden del ordenador:', await page.evaluate(() => Malkevnia.sistemasEstelares.visor.sistema.spec.seed));
    await page.click('.mkv-carto [data-act="exit"]'); await page.waitForFunction(() => !document.querySelector('.mkv-carto'), null, { timeout: 20000 }); console.log(T(), 'botón de volver: bien');
    await page.waitForFunction(() => Malkevnia.modos.actual === 'nave' && !Malkevnia.sistemasEstelares.abierto, null, { timeout: 30000 }); await page.waitForTimeout(1500);
    await page.evaluate(() => { Malkevnia.sistemasEstelares.abrir(); });
    await page.waitForSelector('.mkv-carto canvas', { timeout: 60000 }); await page.waitForTimeout(800);
    console.log(T(), 'al volver a abrir, sigue en:', await page.evaluate(() => Malkevnia.sistemasEstelares.visor.sistema.spec.seed));
  }
  console.log('avisos', logs.filter((l) => !/GPU stall|swiftshader|GL_CLOSE_PATH|fallback|GroupMarker|ERR_FAILED|AudioContext/i.test(l)).slice(0, 10));
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

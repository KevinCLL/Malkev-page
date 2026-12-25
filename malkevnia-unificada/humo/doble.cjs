// Pulsar dos veces seguidas lo que abre o cierra un viaje: no pueden abrirse dos, ni quedarse uno detrás, ni la pantalla en negro al volver.
//
//   NODE_PATH=<donde esté playwright> node doble.cjs <url de la nave> [caso…]      casos: mesa mesa-lento volver ficha-museo ficha-a-pie lanzadera
//
// Va con los fotogramas del navegador y con las teclas y el ratón de verdad, como lo haría un visitante con prisa.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [url, ...pedidos] = process.argv.slice(2), casos = pedidos.length ? pedidos : ['mesa', 'mesa-lento', 'volver', 'ficha-museo', 'ficha-a-pie', 'lanzadera'], fotos = process.env.FOTOS;
(async () => {
  let mal = 0;
  for (const caso of casos) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), avisos = new Map(), apunta = (t) => avisos.set(t, (avisos.get(t) || 0) + 1);
    try {
      const cx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await cx.newPage(), q = (f, a) => p.evaluate(f, a), espera = (ms) => p.waitForTimeout(ms), hasta = (f, ms = 90000) => p.waitForFunction(f, null, { timeout: ms, polling: 80 }).then(() => true, () => false);
      p.on('pageerror', (e) => apunta('excepción ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message|GPU stall|KHR_parallel/.test(m.text())) apunta(m.type() + ' ' + m.text().slice(0, 160)); });
      await p.addInitScript(() => { Element.prototype.requestPointerLock = () => {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch { /* sin almacenamiento */ } });
      await p.goto(url + (url.includes('?') ? '&' : '?') + 'intro=0', { waitUntil: 'load' }); await hasta(() => !!window.Malkevnia?.preparada, 120000); await q(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 100000))]));
      await p.click('#go'); await espera(2500);
      const mira = () => q(() => ({ modo: window.Malkevnia.modos.actual, abiertos: document.querySelectorAll('#uniWrap,#surf,.mk-modo').length }));
      // brillo de la pantalla, de 0 a 255: negro es que no se ve nada
      const brillo = async (n) => { const f = await p.screenshot(); if (fotos) fs.writeFileSync(path.join(fotos, `doble-${caso}-${n}.png`), f); return q(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 64, 36); const o = g.getImageData(0, 0, 64, 36).data; let s = 0; for (let k = 0; k < o.length; k += 4) s += (o[k] + o[k + 1] + o[k + 2]) / 3; return +(s / (64 * 36)).toFixed(1); }, f.toString('base64')); };
      // de pie ante algo: se prueban sitios alrededor hasta que la nave ofrezca lo que se busca (la tripulación anda por ahí y se pone en medio)
      const ante = async (dx, dz, rotulo) => {
        for (let i = 0; i < 24; i++) {
          await q(([dx, dz, i]) => { const M = window.Malkevnia, R = M.rooms, r = Array.isArray(R) ? R.find((x) => x.id === 'puente') : R.puente, c = r.b || r, g = i * 1.9, l = i ? .5 + (i % 4) * .3 : 0; M.player.x = c.cx + dx + Math.cos(g) * l; M.player.z = (dz === 'z0' ? c.z0 + 3 : c.cz + dz) + Math.sin(g) * l; }, [dx, dz, i]);
          await espera(500); if ((await q(() => { const e = document.getElementById('prompt'); return e && !e.hidden ? e.textContent : ''; })).includes(rotulo)) return;
        }
        throw new Error('la nave no ofrece «' + rotulo + '»');
      };
      const centro = (s, t) => q(([s, t]) => { const e = [...document.querySelectorAll(s)].filter((x) => x.getClientRects().length && (!t || x.textContent.includes(t)))[0]; if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [s, t]);
      const dosClics = async (s, t, ms = 160) => { const c = await centro(s, t); if (!c) throw new Error('no está ' + s); await p.mouse.click(...c); await espera(ms); await p.mouse.click(...c); };
      const dosTeclas = async (k, ms) => { await p.keyboard.press(k); await espera(ms); await p.keyboard.press(k); };
      const enViaje = () => hasta(() => window.Malkevnia.modos.instancia?.isRunning?.()), enTierra = () => hasta(() => { const u = window.Malkevnia.modos.instancia; return u?._state?.().travel === null && getComputedStyle(document.querySelector('.uv-card')).visibility !== 'hidden' && u._state().current >= 0; });
      let bien = true; const dice = (t, ok, x) => { bien &&= ok; console.log(`   ${ok ? 'ok ' : 'MAL'} ${t} ${JSON.stringify(x)}`); };
      const abiertoUno = async (t) => { const m = await mira(), l = await brillo('abierto'); dice(t, m.abiertos === 1 && l > 8, { ...m, brillo: l }); };
      const deVuelta = async () => { await hasta(() => window.Malkevnia.modos.actual === 'nave', 30000); await espera(3000); const m = await mira(), l = await brillo('vuelta'); dice('de vuelta', m.modo === 'nave' && m.abiertos === 0 && l > 8, { ...m, brillo: l }); };
      const volver = () => q(() => { const v = [...document.querySelectorAll('.mk-volver,.s-back,.mk-salir')].filter((x) => x.getClientRects().length).pop(); v?.click(); return !!v; });
      console.log(`== ${caso}`);
      if (caso === 'mesa' || caso === 'mesa-lento') { await ante(-1.1, 0, 'Trazar rumbo'); await dosTeclas('KeyE', caso === 'mesa' ? 60 : 180); await enViaje(); await espera(1500); await abiertoUno('se abre uno solo'); await volver(); await deVuelta(); }
      if (caso === 'volver') { await ante(-1.1, 0, 'Trazar rumbo'); await p.keyboard.press('KeyE'); await enViaje(); await espera(1500); await dosClics('.mk-volver'); await deVuelta(); await ante(-1.1, 0, 'Trazar rumbo'); await p.keyboard.press('KeyE'); await enViaje(); await espera(1500); await abiertoUno('se vuelve a abrir'); await volver(); await deVuelta(); }
      if (caso.startsWith('ficha')) {
        await q(() => { window.Malkevnia.openUniverse('izaro'); }); await enViaje(); await enTierra(); await espera(900);
        await dosClics(caso === 'ficha-museo' ? '.uv-card .mk-descender' : '.uv-card button', caso === 'ficha-museo' ? '' : 'Bajar a pie'); await hasta(() => window.Malkevnia.modos.actual === 'superficie'); await hasta(() => !!window.Malkevnia.modos.instancia, 90000); await espera(6000);
        await abiertoUno('se baja una sola vez'); await volver(); await deVuelta();
      }
      if (caso === 'lanzadera') { await ante(1.2, 'z0', 'La Libélula'); await p.keyboard.press('KeyE'); await espera(700); await hasta(() => !document.querySelector('.lg-avisos > *'), 40000); await dosClics('#pBtns button', 'Izaro'); await hasta(() => window.Malkevnia.modos.actual === 'superficie'); await hasta(() => !!window.Malkevnia.modos.instancia, 90000); await espera(5000); await abiertoUno('se baja una sola vez'); await volver(); await deVuelta(); }
      if ([...avisos.keys()].some((t) => /^(excepción|error)/.test(t))) dice('sin errores', false, [...avisos]);
      if (!bien) mal++;
    } catch (e) { mal++; console.log('   MAL', caso, e.message.slice(0, 300), [...avisos].slice(0, 3)); } finally { await b.close(); }
  }
  console.log(mal ? `${mal} casos mal` : 'todo bien'); process.exit(mal ? 1 : 0);
})();

// node cierra.cjs [carpeta] [semilla]: cerrar la cartografía en cualquier momento de la llegada no deja errores en la consola. Con los tiempos de Windows (MS=ms.json), que es donde al cerrar quedan sombreadores a medias.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const mod = process.argv[2] || 'sistemas-estelares', s = process.argv[3] || 'crisol', D = path.join(__dirname, 'direct3d/'), espia = `window.__ms = ${fs.readFileSync(process.env.MS || D + 'd/ms.json', 'utf8')}; ${fs.readFileSync(D + 'fisgon.js', 'utf8')}`;
  const browser = await chromium.launch(require('./navegador.cjs')); let malos = 0;
  for (const [cuando, ms] of [['al pedirlo', 0], ['montando', 60], ['tras la cortina', 300], ['tras la cortina', 900], ['ya llegado', 1600], ['ya llegado', 2600], ['ya llegado', 4000]]) {
    const page = await browser.newPage({ viewport: { width: 400, height: 260 } }), logs = [];
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) logs.push(m.text().slice(0, 200)); });
    await page.addInitScript('window.__mudo = true;'); await page.addInitScript(espia);
    await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function () {}; });
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=media#itaca`); await page.waitForFunction(() => window.listo && visor.sistema?.time > 0 && !visor.root.classList.contains('saltando'), null, { timeout: 60000, polling: 20 });
    const r = await page.evaluate(async ([s, ms]) => { visor.cargar(s); await new Promise((ok) => setTimeout(ok, ms)); const q = visor.renderer.info.programs.filter((p) => !p.isReady()).length; visor.dispose(); return q; }, [s, ms]);
    await page.waitForTimeout(1500); console.log(`${String(ms).padStart(5)} ms · ${cuando.padEnd(16)} ${String(r).padStart(3)} sombreadores a medias · ${logs.length ? logs.length + ' errores: ' + [...new Set(logs)].slice(0, 2).join(' | ') : 'sin errores'}`); malos += logs.length; await page.close();
  }
  await browser.close(); console.log(malos ? 'MAL' : 'bien');
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

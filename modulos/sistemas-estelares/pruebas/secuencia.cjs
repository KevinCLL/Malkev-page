// node secuencia.cjs <ancho> <alto> <prefijo> <segundos,segundos,…> <semilla>…: fotos de la llegada a segundos exactos, como iría en un equipo rápido.
// Sin semillas, los veinte destinos. Cada destino llega como en su botón: si trae `llegada`, mirando a ese planeta.
// LLEGADA='{"id":"A-d","contraluz":0.6}' delante prueba otra manera de llegar.
const { chromium } = require('playwright');
(async () => {
  const { DESTINOS } = await import(require('url').pathToFileURL(require('path').join(__dirname, 'modulos/sistemas-estelares/destinos.js')).href);
  const [w, h, pre, ts, ...pedidas] = process.argv.slice(2), tiempos = ts.split(',').map(Number), semillas = pedidas.length ? pedidas : DESTINOS.map((d) => d.semilla);
  const browser = await chromium.launch(require('./navegador.cjs'));
  for (const s of semillas) {
    const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: +w < 760, hasTouch: +w < 760 }); const logs = [];
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
    await page.addInitScript(() => {
      let t = 1000; const cola = []; performance.now = () => t; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {};
      window.__paso = (ms) => { t += ms; for (const f of cola.splice(0)) f(t); }; window.__mudo = false;
      // En los pasos mudos no se pinta nada con la forma de la pantalla (ni el resplandor ni la nebulosa), pero sí lo que se hornea aparte: el cielo y los mapas de los planetas
      const P = WebGL2RenderingContext.prototype, vp = P.viewport; let deLado = false;
      P.viewport = function (x, y, w, h) { const c = this.canvas; deLado = Math.abs((w * c.height) / (h * c.width) - 1) < 0.03; return vp.call(this, x, y, w, h); };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer']) { const o = P[k]; P[k] = function (...a) { if (!window.__mudo || !deLado) return o.apply(this, a); }; }
    });
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=${process.env.C || 'media'}#${encodeURIComponent(s)}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
    await page.addStyleTag({ content: '.mkv-carto .loading{display:none!important}.mkv-carto *{transition:none!important}.mkv-carto canvas.mkv-c{opacity:1!important}' });
    const info = await page.evaluate(async (llegada) => {
      // El cielo y los planetas se pintan a trozos: se dejan terminar antes de poner el reloj en marcha
      for (let i = 0; i < 600 && !(visor.sistema.time > 0); i++) { __paso(i > 60 ? 100 : 0.01); await new Promise((r) => setTimeout(r, 4)); }
      visor.cargar(visor.sistema.spec.seed, llegada || undefined); for (let i = 0; i < 600; i++) { __paso(0.0001); await new Promise((r) => setTimeout(r, 6)); if (visor.sistema.time > 0) break; }
      // El cielo va cara a cara y los planetas por orden: unos cuantos pasos más, sin que corra el tiempo, hasta que estén todos
      const falta = () => visor.sistema.bodies.some((b) => b.asa && b.asa.listo === false); window.__mudo = true;
      for (let i = 0; i < 700 && (i < 60 || falta()); i++) { __paso(0.0001); await new Promise((r) => setTimeout(r, 6)); } window.__mudo = false;
      window.__t0 = visor.sistema.time; return { t: visor.sistema.time };
    }, process.env.LLEGADA ? JSON.parse(process.env.LLEGADA) : DESTINOS.find((d) => d.semilla === s)?.llegada || null);
    let ahora = 0;
    for (const t of tiempos) {
      await page.evaluate(async ([de, a]) => { window.__mudo = true; const n = Math.round((a - de) * 60); for (let i = 0; i < n; i++) { if (i === n - 1) window.__mudo = false; __paso(1000 / 60); if (i % 30 === 29) await new Promise((r) => setTimeout(r, 0)); } window.__mudo = true;
        for (let i = 0; i < 400 && (i < 8 || visor.sistema.bodies.some((b) => b.asa && b.asa.listo === false)); i++) { __paso(0.0001); await new Promise((r) => setTimeout(r, 6)); }
        window.__mudo = false; for (let i = 0; i < 3; i++) { __paso(0.0001); await new Promise((r) => setTimeout(r, 30)); } }, [ahora, t]);
      ahora = t; const p = await page.evaluate(() => { const c = document.querySelector('canvas.mkv-c'); __paso(0.0001); return c.toDataURL('image/png').length; }).catch(() => 0);
      await page.screenshot({ path: `${pre}${s}-${t}.png`, timeout: 60000 }).catch((e) => logs.push('foto ' + e.message.slice(0, 80)));
    }
    console.log(s, JSON.stringify(info), logs.filter((l) => !/KHR_/.test(l)).slice(0, 3)); await page.close();
  }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

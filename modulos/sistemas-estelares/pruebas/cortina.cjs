// node cortina.cjs <semilla>[,<semilla>…] [carpeta]: cronología de una llegada con los ms que tarda en Windows cada sombreador (MS=ms.json, de medir.mjs): cuándo se levanta la cortina,
// qué piezas se quedan fuera porque siguen compilándose y cuándo entran. De serie solo salen los programas de más de 1 s; TODO=1 los saca todos. No se dibuja nada. EXO=1 · C=alta
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const D = path.join(__dirname, 'direct3d/'), ms = fs.readFileSync(process.env.MS || D + 'd/ms.json', 'utf8'), fisgon = fs.readFileSync(D + 'fisgon.js', 'utf8'), [sem, mod = 'sistemas-estelares'] = process.argv.slice(2);
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); const logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  await page.addInitScript(`window.__ms = ${ms}; ${fisgon}`);
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function () {}; });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=${process.env.C || 'alta'}${process.env.EXO ? '&exo=1' : ''}#malkevnia`); await page.waitForFunction(() => window.listo && visor.sistema?.time > 0 && !visor.root.classList.contains('saltando'), null, { timeout: 90000, polling: 50 });
  for (const s of sem.split(',')) {
    const r = await page.evaluate(async (s) => {
      const pausa = (n) => new Promise((r) => setTimeout(r, n)), fuera = () => { const l = []; visor.scene.traverse((o) => { if (o.material && o.layers.mask === 0) l.push(o.name || o.parent?.name || o.type); }); return l; }; await pausa(1500);
      const n0 = __prog.length, t0 = performance.now(), ev = []; visor.cargar(s); ev.push([performance.now() - t0, null, 0, 'montado']); let antes = -1;
      while (performance.now() - t0 < 16000) { const t = performance.now() - t0;
        if (antes < 0) { if (!visor.root.classList.contains('saltando') && visor.sistema.time > 0) { const l = fuera(); antes = l.length; ev.push([t, null, 0, 'SE LEVANTA LA CORTINA' + (antes ? ` · faltan ${antes}: ${[...new Set(l)].slice(0, 12).join(' ')}` : '')]); if (!antes) break; } }
        else { const l = fuera(); if (l.length !== antes) { ev.push([t, null, 0, `entran ${antes - l.length}, quedan ${l.length}`]); antes = l.length; if (!antes) break; } }
        await pausa(4); }
      for (const q of __prog.slice(n0)) ev.push([q.t - t0, q.fin - t0, q.ms, `sombreador ${(/#define SHADER_NAME (\S+)/.exec(q.f) || [])[1] || q.hf}, ${q.ms} ms${q.espera > 1 ? `, y la página parada ${Math.round(q.espera)}` : ''}`]);
      return ev.sort((a, b) => a[0] - b[0]); }, s);
    console.log('== ' + s); for (const [t, fin, tarda, que] of r) if (fin === null || tarda > 1000 || process.env.TODO) console.log(String(Math.round(t)).padStart(7) + (fin === null ? '' : ' → ' + Math.round(fin)), que);
  }
  console.log(logs.length ? logs.slice(0, 3) : 'sin errores'); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

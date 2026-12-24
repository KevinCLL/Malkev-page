// node igual.cjs <carpeta A> <carpeta B> <segundos,…> <semilla>…: ¿sale la misma imagen con dos copias del módulo? Las monta a la vez, con el mismo reloj, y compara
// píxel a píxel lo que se ve a esos segundos de la llegada. Con FOTOS=prefijo guarda las dos imágenes y la diferencia (×8). C=alta|media|baja · EXO=1 · W, H
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const { DESTINOS } = await import(require('url').pathToFileURL(require('path').join(__dirname, 'modulos/sistemas-estelares/destinos.js')).href);
  const [A, B, ts, ...pedidas] = process.argv.slice(2), tiempos = ts.split(',').map(Number), semillas = pedidas.length ? pedidas : DESTINOS.map((d) => d.semilla), W = +(process.env.W || 640), H = +(process.env.H || 400);
  const browser = await chromium.launch(require('./navegador.cjs')); let peor = 0;
  const abre = async (mod, s) => {
    const page = await browser.newPage({ viewport: { width: W, height: H } }); page.logs = []; page.on('pageerror', (e) => page.logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') page.logs.push(m.text().slice(0, 300)); });
    await page.addInitScript(() => { let t = 1000; const cola = []; performance.now = () => t; Date.now = () => 1.7e12 + t; let az = 7; Math.random = () => (az = (az * 16807) % 2147483647) / 2147483647; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {}; window.__paso = (ms) => { t += ms; for (const f of cola.splice(0)) f(t); }; window.__mudo = false;
      // En los pasos mudos no se pinta nada con la forma de la pantalla, pero sí lo que se hornea aparte: el cielo y los mapas de los planetas
      const P = WebGL2RenderingContext.prototype, vp = P.viewport; let deLado = false; P.viewport = function (x, y, w, h) { const c = this.canvas; deLado = Math.abs((w * c.height) / (h * c.width) - 1) < 0.03; return vp.call(this, x, y, w, h); };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer']) { const o = P[k]; P[k] = function (...q) { if (!window.__mudo || !deLado) return o.apply(this, q); }; } });
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=${process.env.C || 'alta'}${process.env.EXO ? '&exo=1' : ''}#${encodeURIComponent(s)}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 }); return page; };
  for (const s of semillas) {
    const P = [await abre(A, s), await abre(B, s)]; const l = DESTINOS.find((d) => d.semilla === s)?.llegada || null;
    const listo = await Promise.all(P.map((p) => p.evaluate(async (llegada) => {
      window.__mudo = true; const espera = () => new Promise((r) => setTimeout(r, 4)), falta = () => visor.sistema.bodies.some((b) => b.asa && b.asa.listo === false); for (let i = 0; i < 900 && !(visor.sistema.time > 0); i++) { __paso(i > 60 ? 100 : 0.01); await espera(); }
      visor.cargar(visor.sistema.spec.seed, llegada || undefined); for (let i = 0; i < 9000 && !(visor.sistema.time > 0); i++) { __paso(0.0001); await espera(); }
      for (let i = 0; i < 900 && (i < 60 || falta()); i++) { __paso(0.0001); await espera(); } window.__mudo = false; for (let i = 0; i < 3; i++) { __paso(0.0001); await espera(); } return [visor.sistema.time, falta()]; }, l))); let antes = 0; const sal = [];
    for (const t of tiempos) {
      const im = await Promise.all(P.map((p) => p.evaluate(async ([n]) => { for (let i = 0; i < n; i++) { window.__mudo = i < n - 1; __paso(1000 / 30); if (i % 10 === 9) await new Promise((r) => setTimeout(r)); } const c = document.querySelector('canvas.mkv-c'); __paso(0.0001); const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const x = k.getContext('2d'); x.drawImage(c, 0, 0); window.__k = k;
        const d = x.getImageData(0, 0, k.width, k.height).data; let b = ''; for (let i = 0; i < d.length; i += 32768) b += String.fromCharCode.apply(null, d.subarray(i, i + 32768)); return [k.width, k.height, btoa(b)]; }, [Math.round((t - antes) * 30)]))); antes = t;
      const [a, b] = im.map((q) => Buffer.from(q[2], 'base64')); let n = 0, mx = 0, sum = 0, luz = 0; for (let i = 0; i < a.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(a[i] - b[i]); luz += a[i]; if (d) { sum += d; if (d > mx) mx = d; if (d > 3) n++; } }
      sal.push(`${t}s: máx ${mx}, más de 3 en ${(100 * n / (a.length * 0.75)).toFixed(3)} %, media ${(sum / (a.length * 0.75)).toFixed(4)} (luz ${(luz / (a.length * 0.75)).toFixed(1)})`); peor = Math.max(peor, 100 * n / (a.length * 0.75));
      if (process.env.FOTOS) { const F = process.env.FOTOS; for (const [i, p] of P.entries()) fs.writeFileSync(`${F}${s}-${t}-${i ? 'B' : 'A'}.png`, Buffer.from((await p.evaluate(() => window.__k.toDataURL('image/png'))).split(',')[1], 'base64')); }
    }
    console.log(s.padEnd(12), JSON.stringify(listo), sal.join(' · '), P.flatMap((p) => p.logs).filter((x) => !/KHR_/.test(x)).slice(0, 2)); for (const p of P) await p.close();
  }
  console.log('peor', peor.toFixed(3), '%'); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

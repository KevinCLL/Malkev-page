// node giro.cjs <semilla> <id>: elige un cuerpo de la lista, arrastra, se aleja y se acerca, y mide si su estrella se queda quieta respecto a la cámara cuando debe
const { chromium } = require('playwright');
(async () => {
  const [seed = 'crisol', id = 'B', w = 1280, h = 720] = process.argv.slice(2);
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: +w, height: +h } }); const logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.addInitScript(() => {
    let t = 1000; const cola = []; performance.now = () => t; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {};
    window.__paso = (ms) => { t += ms; for (const f of cola.splice(0)) f(t); }; window.__avanza = async (s) => { for (let i = 0; i < s * 30; i++) { __paso(1000 / 30); if (i % 20 === 19) await new Promise((r) => setTimeout(r, 0)); } };
    const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'generateMipmap', 'clear']) P[k] = () => {};
  });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja#` + seed); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
  await page.evaluate(async () => { for (let i = 0; i < 400 && !(visor.sistema.time > 0); i++) { __paso(i > 60 ? 100 : 0.01); await new Promise((r) => setTimeout(r, 4)); } });
  const mide = () => page.evaluate((id) => {
    const s = visor.sistema, b = s.getBody(id), c = visor.camera, o = c.position.clone().sub(b.position); let D = 1e9, e = null;
    for (const x of s.bodies) if (x.tipo === 'estrella' && x !== b) { const d = x.position.distanceTo(b.position); if (d < D) { D = d; e = x; } }
    if (!e) return { dist: +o.length().toFixed(1) };
    const v = e.position.clone().sub(b.position), a = (Math.atan2(o.x, o.z) - Math.atan2(v.x, v.z)) * 180 / Math.PI;
    return { dist: +o.length().toFixed(1), estrellaA: +D.toFixed(1), angulo: +(((a + 540) % 360) - 180).toFixed(1), camaraEstrella: +c.position.distanceTo(e.position).toFixed(1), radio: +(e.radioVista || e.radio).toFixed(1), paso: document.querySelector('.speeds [aria-pressed=true]').textContent, t: +s.time.toFixed(1) };
  }, id);
  const di = async (q) => console.log(q.padEnd(34), JSON.stringify(await mide()));
  await page.evaluate(() => __avanza(4)); await di('recién llegado al sistema');
  await page.evaluate((id) => { document.querySelector(`.sys [data-focus="${id}"]`).click(); return __avanza(3); }, id); await di('elegido de la lista');
  await page.evaluate(() => __avanza(20)); await di('20 s después');
  await page.mouse.move(w * 0.6, h * 0.5); await page.mouse.down(); await page.mouse.move(w * 0.6 + 120, h * 0.5 + 10, { steps: 6 }); await page.evaluate(() => __avanza(0.3)); await page.mouse.up(); await page.evaluate(() => __avanza(1.5)); await di('arrastrando 120 px');
  await page.evaluate(() => __avanza(20)); await di('20 s después');
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, 400); await page.evaluate(() => __avanza(0.1)); } await page.evaluate(() => __avanza(1)); await di('alejándose con la rueda');
  await page.evaluate(() => __avanza(20)); await di('20 s después');
  for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -400); await page.evaluate(() => __avanza(0.1)); } await page.evaluate(() => __avanza(1)); await di('acercándose otra vez');
  await page.evaluate(() => __avanza(20)); await di('20 s después');
  await page.evaluate(() => { document.querySelector('[data-act="general"]')?.click(); return __avanza(3); }); console.log('vista general, paso', await page.evaluate(() => document.querySelector('.speeds [aria-pressed=true]').textContent));
  console.log('errores', logs.slice(0, 3)); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

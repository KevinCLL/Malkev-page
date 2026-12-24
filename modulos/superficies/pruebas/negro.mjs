// negro.mjs "<query>"… : con el bucle de verdad en marcha, fuerza cambios de resolución y de tamaño de ventana y mira si algún fotograma se enseña en negro o si se piden destinos nuevos a la tarjeta
import { createRequire } from 'node:module'; import fs from 'node:fs'; const require = createRequire(import.meta.url); const { chromium } = require('playwright'); const E = process.env, DEPS = E.DEPS; let mal = 0;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const q of process.argv.slice(2)) {
  const page = await browser.newPage({ viewport: { width: 400, height: 240 } }); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(DEPS + rel) }); });
  await page.addInitScript(() => { // lo que se va a enseñar se mira cuando ya han corrido todos los avisos del fotograma, justo antes de que el navegador lo componga
    const G = WebGL2RenderingContext.prototype, S = window.__v = { f: 0, negros: 0, lienzo: 0, destinos: 0, media: [] }; for (const k of ['texStorage2D', 'renderbufferStorageMultisample']) { const o = G[k]; G[k] = function (...a) { const [w, h] = k === 'texStorage2D' ? [a[3], a[4]] : [a[3], a[4]]; if (w * h > 60 * 60) S.destinos++; return o.apply(this, a); }; }
    const d = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'); Object.defineProperty(HTMLCanvasElement.prototype, 'width', { get: d.get, set(v) { if (this.id === 'c') S.lienzo++; d.set.call(this, v); } });
    window.__mira = () => { const c = document.getElementById('c'), gl = window.juego.renderer.getContext(), px = new Uint8Array(4 * 9); let s = 0; gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (let i = 1; i < 4; i++) { gl.readPixels(Math.floor(c.width * i / 4), Math.floor(c.height * 0.5), 3, 3, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const v of px) s += v; } S.f++; if (s - 255 * 27 < 40) S.negros++; };
  });
  await page.goto(`http://localhost:${E.PUERTO || 8790}/test/direct3d/juego.html?${q}`); await page.waitForFunction(() => window.__pagina, null, { timeout: 60000 }); await page.evaluate(() => window.ir());
  const r = await page.evaluate(async () => { const J = window.juego, S = window.__v, sup = J.superficie; sup.teletransportar(30, 30, 0.6); const e = () => ({ f: S.f, negros: S.negros, lienzo: S.lienzo, destinos: S.destinos, res: +(J.resolucion || 0).toFixed(2) }); const o = {};
    const fin = (n) => new Promise((ok) => { let k = 0; const ob = new ResizeObserver(() => {}); const v = () => { requestAnimationFrame(() => { const c = new MessageChannel(); queueMicrotask(() => {}); setTimeout(() => { if (++k >= n) { ob.disconnect(); ok(); } else v(); }); }); }; v(); });
    const paso = J.renderer.setAnimationLoop; J.start(); await fin(6); const upd = sup.update.bind(sup); // tras cada fotograma del bucle, mirar
    let id = 0; const ciclo = () => { window.__mira(); id = requestAnimationFrame(ciclo); }; id = requestAnimationFrame(ciclo); await fin(8); o.normal = e(); if (J.probarResolucion) { for (const k of [0.8, 0.65, 0.9, 1]) { J.probarResolucion(k); await fin(5); } } o.cambios = e(); document.getElementById('caja').style.right = '80px'; await fin(6); o.ventana = e(); cancelAnimationFrame(id); J.stop(); return o; });
  console.log('==', q, JSON.stringify(r)); if (r.ventana.negros) mal++; await page.close();
}
await browser.close(); process.exitCode = mal ? 1 : 0;

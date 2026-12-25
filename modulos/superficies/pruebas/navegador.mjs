// navegador.mjs : el navegador de las pruebas que miden la carga. En Linux, dibujando por software y con la compilación en paralelo encendida; con ANGLE=d3d11-warp, el Chrome de Windows con su compilador de sombreadores
// En Windows, con ventana: sin ella Chrome no dibuja la pantalla y, a los cuatro fotogramas con cambios, baja requestAnimationFrame a uno por segundo (ThrottleUndrawnFrames en la traza). Parecen parones de un segundo y no lo son
// Sin tarjeta gráfica, dibujar tapa todo lo demás: se dibuja recortado a un píxel, así que cada sombreador se estrena de verdad y casi no cuesta (con ENTERO=1, sin recortar)
import { createRequire } from 'node:module'; import fs from 'node:fs'; const { chromium } = createRequire(import.meta.url)('playwright'), E = process.env;
export async function lanzar() {
  const browser = await chromium.launch(E.ANGLE ? { channel: 'chrome', headless: false, args: ['--use-angle=' + E.ANGLE, '--ignore-gpu-blocklist'] } : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-angle-features=enableParallelCompileAndLink'] });
  const page = await browser.newPage({ viewport: { width: 160, height: 90 } }); page.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 200)));
  await page.route(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//, (r) => { const rel = r.request().url().split('three@0.160.0/')[1]; r.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(E.DEPS + rel) }); });
  if (!E.ENTERO) await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype, sc = P.scissor, quita = P.disable, dame = HTMLCanvasElement.prototype.getContext, ya = new WeakSet(); P.scissor = () => {}; P.disable = function (c) { if (c !== 3089) quita.call(this, c); };
    HTMLCanvasElement.prototype.getContext = function (t, o) { const g = dame.call(this, t, o); if (t === 'webgl2' && g && !ya.has(g)) { ya.add(g); g.enable(3089); sc.call(g, 0, 0, 1, 1); } return g; }; });
  return { browser, page };
}

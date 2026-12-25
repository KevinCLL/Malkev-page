// ¿Qué dibuja Chrome de una capa HTML que no se ve? Cuenta los programas que compila para ella al añadirla a la página (en Linux, con ventana bajo Xvfb).
//   xvfb-run -a node t-capas.mjs
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
const CASOS = {
  'opacity:0 con cristal': 'opacity:0;backdrop-filter:blur(6px);border-radius:999px;background:rgba(18,12,36,.72);border:1px solid #b59bff;box-shadow:0 0 24px rgba(181,155,255,.25)',
  'opacity:0 sin cristal': 'opacity:0;border-radius:999px;background:rgba(18,12,36,.72);border:1px solid #b59bff;box-shadow:0 0 24px rgba(181,155,255,.25)',
  'visibility:hidden con cristal': 'opacity:0;visibility:hidden;backdrop-filter:blur(6px);border-radius:999px;background:rgba(18,12,36,.72);border:1px solid #b59bff;box-shadow:0 0 24px rgba(181,155,255,.25)',
  'a la vista con cristal': 'opacity:1;backdrop-filter:blur(6px);border-radius:999px;background:rgba(18,12,36,.72);border:1px solid #b59bff;box-shadow:0 0 24px rgba(181,155,255,.25)',
};
for (const [n, css] of Object.entries(CASOS)) {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-gpu-rasterization'] }), p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.setContent('<body style="margin:0;background:#07050f"><canvas id=c width=640 height=360 style="position:fixed;inset:0"></canvas><p id=t style="position:fixed;left:20px;top:20px;color:#fff">hola</p>');
  await p.evaluate(() => { const gl = document.getElementById('c').getContext('webgl2'); let i = 0; (function f() { gl.clearColor(.1, .05, (i++ % 60) / 60, 1); gl.clear(gl.COLOR_BUFFER_BIT); requestAnimationFrame(f); })(); }); await p.waitForTimeout(1200);
  await b.startTracing(p, { categories: ['disabled-by-default-skia.shaders', 'viz', 'cc'] }); await p.evaluate((css) => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:200px;top:200px;padding:10px 18px;z-index:45;' + css; document.body.append(d); }, css); await p.waitForTimeout(900);
  const ev = JSON.parse((await b.stopTracing()).toString()).traceEvents, c = ev.filter((e) => e.name === 'shader_compile'); console.log(n.padEnd(32), 'programas nuevos:', c.length); await b.close();
}

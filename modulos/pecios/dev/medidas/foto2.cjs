// foto.cjs · Entra en un sitio con el navegador de pruebas, hace lo que diga un guion y saca una foto de cada paso.
//   node pruebas/foto.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&sitio=../ciudades/coro.js" "/tmp/coro-%.png" [ancho=960] [alto=540] [guion.js]
// Con TACTIL=1 delante, como en un móvil (844×390 tumbado, 390×844 de pie). El guion son trozos de JS separados por una línea con ---; el primer comentario de cada trozo da nombre a su foto, y lo que devuelva se escribe. Dentro está window.sitio (poner, tecla, avanzar, usables, usar, estado, medidas).
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [, , url, sal, W = 960, H = 540, guion] = process.argv; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, ...(process.env.TACTIL ? { hasTouch: true, isMobile: true } : {}) }); await p.addInitScript(() => { Element.prototype.requestPointerLock = function () {}; });
  p.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log(`[${m.type()}]`, t.slice(0, 1500)); }); p.on('pageerror', e => console.log('[error de página]', String(e.stack).slice(0, 1500)));
  const t0 = Date.now(); await p.goto(url); await p.waitForFunction(() => window.listo || window.portadaLista || window.fallo, null, { timeout: 240000 }).catch(e => console.log('sin acabar:', e.message)); console.log('carga', Date.now() - t0, 'ms', await p.evaluate(() => window.fallo || 'bien'));
  const pasos = guion ? (fs.existsSync(guion) ? fs.readFileSync(guion, 'utf8') : guion).split('\n---\n') : ['']; let i = 0, mal = false;
  for (const g of pasos) { const m = [...g.matchAll(/^\s*\/\/ (\S+)$/gm)][0], n = m ? m[1] : i; const t = Date.now(); try { const r = await p.evaluate(new Function('return (async()=>{' + g + '\nawait new Promise(r=>setTimeout(r,30));})()')); if (r !== undefined) console.log(n, JSON.stringify(r)); await p.evaluate(() => window.sitio?.pintar()); } catch (e) { console.log(n, 'FALLO', e.message.slice(0, 420)); mal = true; } await p.screenshot({ path: sal.replace('%', n) }); console.log('foto', n, Date.now() - t, 'ms'); i++; if (mal && process.env.PARA) break; }
  await b.close();
})();

// node atributos.cjs <semilla>…: atributos que no son de coma flotante (Direct3D compila otro sombreador al dibujarlos) y materiales que se dibujan como puntos o líneas
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs')); const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function () {}; });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${process.env.MOD || 'sistemas-estelares'}&c=alta&exo=1#malkevnia`); await page.waitForFunction(() => window.listo && visor.sistema?.time > 0, null, { timeout: 60000, polling: 50 });
  for (const s of process.argv.slice(2)) { const r = await page.evaluate(async (s) => { visor.cargar(s); while (visor.root.classList.contains('saltando')) await new Promise((r) => setTimeout(r, 20)); const M = new Map(); visor.scene.traverse((o) => { if (!o.geometry) return; for (const [k, a] of Object.entries(o.geometry.attributes)) { const t = (a.array || a.data?.array)?.constructor.name; if (t !== 'Float32Array') { const q = `${o.type} ${o.name || o.parent?.name || ''} · ${k} ${t}×${a.itemSize}${a.normalized ? ' normalizado' : ''}`; M.set(q, (M.get(q) || 0) + 1); } } }); return [...M]; }, s); console.log('== ' + s); for (const [k, n] of r) console.log(`  ${n}× ${k}`); }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

// node barra.cjs <semilla>: mira a muchos anchos si las piezas de la interfaz se pisan entre sí o se salen
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'generateMipmap', 'clear']) P[k] = function () {}; });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=baja#${process.argv[2] || 'crisol'}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 }); await page.waitForTimeout(1500);
  for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720], [1100, 700], [1024, 768], [960, 640], [900, 700], [844, 390], [820, 1180], [800, 600], [768, 1024], [740, 360], [700, 900], [600, 800], [480, 800], [430, 932], [390, 780], [360, 640], [320, 568]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(350);
    const r = await page.evaluate(() => {
      const raiz = document.querySelector('.mkv-carto'), W = innerWidth, H = innerHeight, ve = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && b.width > 1 && b.height > 1; };
      const piezas = [...raiz.children].filter((e) => !/CANVAS|STYLE/.test(e.tagName) && ve(e) && !e.classList.contains('labels') && !e.classList.contains('loading')).map((e) => { const b = e.getBoundingClientRect(); return { n: e.className || e.tagName, x: b.left, y: b.top, r: b.right, b: b.bottom, sw: e.scrollWidth - e.clientWidth }; });
      const out = []; for (const p of piezas) { if (p.r > W + 1 || p.x < -1 || p.b > H + 1 || p.y < -1) out.push(`fuera: ${p.n} ${Math.round(p.x)}–${Math.round(p.r)} × ${Math.round(p.y)}–${Math.round(p.b)}`); if (p.sw > 1) out.push(`se desplaza: ${p.n} +${p.sw}`); }
      for (let i = 0; i < piezas.length; i++) for (let j = i + 1; j < piezas.length; j++) { const a = piezas[i], b = piezas[j], ox = Math.min(a.r, b.r) - Math.max(a.x, b.x), oy = Math.min(a.b, b.b) - Math.max(a.y, b.y); if (ox > 1 && oy > 1 && !(a.x <= 0 && a.r >= W) && !(b.x <= 0 && b.r >= W)) out.push(`se pisan: ${a.n} y ${b.n} (${Math.round(ox)}×${Math.round(oy)})`); }
      return { n: piezas.map((p) => p.n).join(','), out };
    });
    if (process.env.PNG && (w === 768 || w === 900 || w === 1024)) await page.screenshot({ path: `${process.env.PNG}-${w}.png` });
    console.log(`${w}×${h}`, r.out.length ? r.out.join(' | ') : 'bien', w === 1280 ? `[${r.n}]` : '');
  }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

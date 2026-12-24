// node lista.cjs <ancho>x<alto> <índice> <prefijo>: abre «Destinos», elige uno como lo haría una persona y mira cómo llega
const { chromium } = require('playwright');
(async () => {
  const [tam, idx, pre] = process.argv.slice(2), [W, H] = tam.split('x').map(Number), mob = W < 760 || H < 480;
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob }); const logs = [];
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=${process.env.C || 'media'}#crisol`); await page.waitForFunction(() => window.listo);
  await page.waitForTimeout(3000);
  await page.click('[data-act="destinos"]'); await page.waitForSelector('.dest'); await page.waitForTimeout(500);
  await page.screenshot({ path: `${pre}-lista.png`, timeout: 60000 });
  const hoja = await page.evaluate(() => { const h = document.querySelector('.hoja'), r = [...document.querySelectorAll('.dest')].map((d) => d.getBoundingClientRect()); return { n: r.length, columnas: new Set(r.map((x) => Math.round(x.left))).size, alto: h.scrollHeight, visible: h.clientHeight, desborda: document.documentElement.scrollWidth > innerWidth }; });
  await page.locator('.dest').nth(+idx).scrollIntoViewIfNeeded(); await page.locator('.dest').nth(+idx).click();
  await page.waitForFunction(() => { const s = visor.sistema; return s && s.spec.seed !== 'crisol'; });
  const lee = () => page.evaluate(() => { const s = visor.sistema, c = visor.camera, st = document.querySelector('.sys [aria-current]')?.dataset.focus, b = st && s.getBody(st); if (!b?.asa) return { foco: st };
    const d = c.position.clone().sub(b.position), l = b.asa.lightDirection; const ang = d.angleTo(l) * 180 / Math.PI; return { foco: st, dist: +d.length().toFixed(2), luzCamara: +ang.toFixed(1), listo: b.asa.uniforms.uListo.value, t: +s.time.toFixed(1), paso: document.querySelector('.speeds [aria-pressed=true]').textContent }; });
  await page.waitForFunction(() => { const s = visor.sistema, st = document.querySelector('.sys [aria-current]')?.dataset.focus, b = st && s.getBody(st); return !b?.asa || b.asa.uniforms.uListo.value >= 1; }, null, { timeout: 60000 }).catch(() => logs.push('sin hornear'));
  await page.waitForTimeout(6000); console.log(JSON.stringify(await lee()));
  await page.screenshot({ path: `${pre}-llega.png`, timeout: 60000 });
  await page.waitForTimeout(8000); console.log(JSON.stringify(await lee()));
  // Al tocar la vista se suelta
  await page.mouse.move(W * 0.6, H * 0.5); await page.mouse.down(); await page.mouse.move(W * 0.6 + 40, H * 0.5 + 5, { steps: 4 }); await page.mouse.up();
  await page.waitForTimeout(1500); console.log('tras tocar', JSON.stringify(await lee()));
  console.log(tam, JSON.stringify(hoja), logs.slice(0, 5)); await browser.close();
})();

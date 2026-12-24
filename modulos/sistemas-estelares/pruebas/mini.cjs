// node mini.cjs <semilla>[|<ms>][|<json llegada>] …  -> m-<semilla>.png  (solo el lienzo, 640x400, sin interfaz)
// Enseña lo mismo que se ve al llegar: usa la `llegada` del destino en destinos.js, o la que se le pase.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const W = +(process.env.W || 640), H = +(process.env.H || 400);
  for (const arg of process.argv.slice(2)) {
    const [seed, ms, json] = arg.split('|');
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const logs = []; page.on('pageerror', (e) => logs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
    await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?c=${process.env.C || 'alta'}#${encodeURIComponent(seed)}`);
    await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
    await page.addStyleTag({ content: '.mkv-carto>*:not(canvas.mkv-c){display:none!important}' });
    const ll = await page.evaluate(async ([seed, json]) => {
      const d = (await import('./modulos/sistemas-estelares/destinos.js')).DESTINOS.find((x) => x.semilla === seed), ll = json ? JSON.parse(json) : d?.llegada;
      visor.cargar(seed, ll); visor.camera.clearViewOffset(); return ll ?? visor.sistema.portada();
    }, [seed, json]);
    // Que esté horneado el planeta al que se llega, y luego un rato para que acaben de aparecer el cielo y las nebulosas
    await page.waitForFunction((id) => (visor.sistema.getBody(id)?.asa?.uniforms.uListo?.value ?? 1) >= 1, ll.id, { timeout: 50000 }).catch(() => logs.push('sin hornear'));
    await page.waitForTimeout(+(ms || 9000));
    await page.screenshot({ path: `m-${seed}.png`, timeout: 60000 });
    console.log(seed, JSON.stringify(ll), logs.slice(0, 3)); await page.close();
  }
  await browser.close();
})();

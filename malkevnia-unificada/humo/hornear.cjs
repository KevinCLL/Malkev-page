// Genera la luz horneada que se guarda en unificada/horno/ (ver unificada/horno.js).   node humo/hornear.cjs <url de la build>
// Hay que volver a pasarlo cuando cambie el camarote (o los datos de sus favoritos) y después reconstruir.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const url = new URL(process.argv.find(x => /^https?:/.test(x)) || 'http://127.0.0.1:8810/index.html'); url.searchParams.set('intro', '0');
const DE = { bajo: 'baja', medio: 'media', alto: 'alta' }, sale = path.join(__dirname, '../unificada/horno');
(async () => {
  fs.mkdirSync(sale, { recursive: true });
  for (const [preset, calidad] of Object.entries(DE)) {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await (await b.newContext({ viewport: { width: 480, height: 270 }, locale: 'es-ES' })).newPage();
    await page.addInitScript(p => { window.MALKEVNIA_HORNO_NOTA = true; localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: p, dinamica: false })); }, preset);
    await page.goto(url.href, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.MALKEVNIA_HORNO?.nota('camarote'), null, { timeout: 180000 });
    const r = await page.evaluate(() => ({ calidad: window.Malkevnia.calidad(), nota: window.MALKEVNIA_HORNO.nota('camarote') })); await b.close();
    if (r.calidad !== calidad) throw new Error(`se esperaba ${calidad} y salió ${r.calidad}`);
    const f = path.join(sale, `camarote-${calidad}.js`), t = `// Luz del camarote en calidad ${calidad}. Lo genera humo/hornear.cjs: no se edita a mano.\nexport default ${JSON.stringify(r.nota)};\n`;
    fs.writeFileSync(f, t); console.log(`${calidad}: ${r.nota.piezas.length} piezas, ${r.nota.piezas.reduce((a, p) => a + p[0], 0)} vértices, ${(t.length / 1024).toFixed(0)} KB (${(require('zlib').gzipSync(t).length / 1024).toFixed(0)} KB comprimido)`);
  }
})().catch(e => { console.error(e); process.exit(1); });

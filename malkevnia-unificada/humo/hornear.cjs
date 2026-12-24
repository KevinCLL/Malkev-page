// Genera la luz horneada que se guarda en unificada/horno/ (ver unificada/horno.js).   node humo/hornear.cjs <url de la build> [camarote] [luz]
// Sin más, hace las dos. Hay que volver a pasarlo cuando cambien el camarote (o los datos de sus favoritos) o los muebles y las luces
// de cualquier sala, y después reconstruir.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const url = new URL(process.argv.find(x => /^https?:/.test(x)) || 'http://127.0.0.1:8810/index.html'); url.searchParams.set('intro', '0');
const DE = { bajo: 'baja', medio: 'media', alto: 'alta' }, sale = path.join(__dirname, '../unificada/horno'), solo = ['camarote', 'luz'].filter(x => process.argv.includes(x));
const toca = x => !solo.length || solo.includes(x), kb = n => (n / 1024).toFixed(0) + ' KB';
async function abrir(preset) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await b.newContext({ viewport: { width: 480, height: 270 }, locale: 'es-ES' })).newPage();
  await page.addInitScript(p => { window.MALKEVNIA_HORNO_NOTA = true; localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: p, dinamica: false })); }, preset);
  await page.goto(url.href, { waitUntil: 'load', timeout: 120000 });
  return { b, page };
}
function escribir(nombre, titulo, datos, detalle) {
  const f = path.join(sale, nombre + '.js'), t = `// ${titulo}. Lo genera humo/hornear.cjs: no se edita a mano.\nexport default ${JSON.stringify(datos)};\n`;
  fs.writeFileSync(f, t); console.log(`${nombre}: ${detalle}, ${kb(t.length)} (${kb(require('zlib').gzipSync(t).length)} comprimido)`);
}
/** El camarote calcula la luz de cada vértice: un fichero por calidad. */
async function camarote() {
  for (const [preset, calidad] of Object.entries(DE)) {
    const { b, page } = await abrir(preset);
    await page.waitForFunction(() => window.MALKEVNIA_HORNO?.nota('camarote'), null, { timeout: 180000 });
    const r = await page.evaluate(() => ({ calidad: window.Malkevnia.calidad(), nota: window.MALKEVNIA_HORNO.nota('camarote') })); await b.close();
    if (r.calidad !== calidad) throw new Error(`se esperaba ${calidad} y salió ${r.calidad}`);
    escribir(`camarote-${calidad}`, `Luz del camarote en calidad ${calidad}`, r.nota, `${r.nota.piezas.length} piezas, ${r.nota.piezas.reduce((a, p) => a + p[0], 0)} vértices`);
  }
}
/** La luz rebotada de toda la nave y las fotos de los reflejos: un solo fichero para los cuatro niveles (modulos/iluminacion/guardado.js). */
async function luz() {
  const { b, page } = await abrir('ultra');
  await page.waitForFunction(() => window.Malkevnia?.extensiones?.iluminacion && window.Malkevnia.preparada, null, { timeout: 180000 });
  const r = await page.evaluate(async () => {
    const M = window.Malkevnia, il = M.extensiones.iluminacion; await M.preparada; await il.materiales.listas();
    return { ...await il.pipeline.exportarHorno(), sondas: il.pipeline.motor.sondas.total };
  }); await b.close();
  const { sondas, ...datos } = r; if (!datos.fotos || !sondas) throw new Error('la luz de la nave ha salido a medias');
  escribir('luz', 'Luz rebotada y fotos de los reflejos de toda la nave', datos, `${sondas} sondas de luz y ${datos.fotos.n} fotos`);
}
(async () => { fs.mkdirSync(sale, { recursive: true }); if (toca('camarote')) await camarote(); if (toca('luz')) await luz(); })().catch(e => { console.error(e); process.exit(1); });

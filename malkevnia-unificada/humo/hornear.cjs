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
    // Nada escondido: toda la nave encendida y el capitán en su camarote, que esconde los muebles cuando se está a más de 12 m
    const c = M.rooms.camarote, escondido = []; M.visibilidad.pausar(); M.player.x = (c.x0 + c.x1) / 2; M.player.z = (c.z0 + c.z1) / 2;
    // Las puertas, cerradas: la tripulación las abre al pasar, y una abierta se quedaría así para siempre en el reflejo de esa sala
    const { crew, puertas = [] } = M.extensiones.tripulacion || {}, isNear = crew?.isNear; if (crew) crew.isNear = () => false;
    for (let i = 0, t0 = performance.now(); i < 6 || (puertas.some(d => d.abierta > .005) && performance.now() - t0 < 20000); i++) await new Promise(r => requestAnimationFrame(r));
    const mira = o => { if (o.name === 'tripulacion' || o.userData.movil) return; if (o.visible) return o.children.forEach(mira); let n = 0; o.traverse(q => { n += +!!q.isMesh; }); if (n > 8) escondido.push(`${o.name || o.parent?.name || o.type} (${n} piezas)`); }; mira(M.scene);
    const abiertas = puertas.filter(d => d.abierta > .005).length, datos = { ...await il.pipeline.exportarHorno(), sondas: il.pipeline.motor.sondas.total, escondido, abiertas };
    if (crew) crew.isNear = isNear; return datos;
  }); await b.close();
  const { sondas, escondido, abiertas, ...datos } = r; if (!datos.fotos || !sondas) throw new Error('la luz de la nave ha salido a medias');
  if (abiertas) console.warn(`ojo, ${abiertas} puertas se han quedado abiertas y salen así en los reflejos`);
  if (escondido.length) console.warn('ojo, no cuentan para la luz porque estaban escondidos: ' + escondido.join(', '));
  escribir('luz', 'Luz rebotada y fotos de los reflejos de toda la nave', datos, `${sondas} sondas de luz y ${datos.fotos.n} fotos`);
}
(async () => { fs.mkdirSync(sale, { recursive: true }); if (toca('camarote')) await camarote(); if (toca('luz')) await luz(); })().catch(e => { console.error(e); process.exit(1); });

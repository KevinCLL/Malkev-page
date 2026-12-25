// Que la portada no se mueva mientras carga: apunta en cada fotograma dónde está EMBARCAR, en ordenador y en móvil. Se admite que se coloque en
// los primeros 800 ms, cuando llegan las letras. Con --fotos <carpeta>, una foto al medio segundo y otra con la nave lista.
//   node humo/portada.cjs http://localhost:8810/index.html
const { chromium } = require('playwright');
const a = process.argv.slice(2), url = a.find(x => /^https?:/.test(x)), fotos = a.includes('--fotos') ? a[a.indexOf('--fotos') + 1] : null, TACTIL = { hasTouch: true, isMobile: true };
const PANTALLAS = { ordenador: { viewport: { width: 1720, height: 720 } }, movil: { viewport: { width: 412, height: 915 }, ...TACTIL }, tumbado: { viewport: { width: 844, height: 390 }, ...TACTIL } };
(async () => {
  let mal = 0; const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [n, op] of Object.entries(PANTALLAS)) {
    const c = await b.newContext(op), p = await c.newPage(); p.on('pageerror', e => { mal++; console.log('ERROR', e.message); });
    await p.addInitScript(() => { const l = window.__sitios = []; const mira = () => { const r = document.getElementById('go')?.getBoundingClientRect(); if (r?.width && l.at(-1)?.[1] !== Math.round(r.top)) l.push([Math.round(performance.now()), Math.round(r.top)]); requestAnimationFrame(mira); }; requestAnimationFrame(mira); });
    const u = new URL(url); u.searchParams.set('intro', '0'); u.searchParams.set('preset', 'bajo'); await p.goto(u.href, { waitUntil: 'commit' });
    if (fotos) { await p.waitForTimeout(500); await p.screenshot({ path: `${fotos}/${n}-pronto.png` }); }
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.waitForTimeout(300);
    if (fotos) await p.screenshot({ path: `${fotos}/${n}-lista.png` });
    const l = await p.evaluate(() => window.__sitios), bien = l.length > 0 && l.slice(1).every(([t]) => t < 800); if (!bien) mal++;
    console.log(bien ? 'ok   ' : 'FALLO', n, 'EMBARCAR está en', l.map(([t, y]) => `${y} px (${t} ms)`).join(' → ')); await c.close();
  }
  await b.close(); console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// Abre la nave, espera a que esté preparada y ejecuta un trozo de código dentro de la página; escribe lo que devuelva.
//   node humo/pregunta.cjs <url> <fichero.js> [--nivel ultra] [--paseo] [--antes sonda.js] [--ancho 480 --alto 270]
// El fichero es el cuerpo de una función asíncrona con M (window.Malkevnia) a mano:  return M.renderer.info.programs.length
const { chromium } = require('playwright'); const fs = require('fs');
const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-angle-features=enableParallelCompileAndLink'] });
  const ctx = await b.newContext({ viewport: { width: +op('ancho', 480), height: +op('alto', 270) }, locale: 'es-ES' }), page = await ctx.newPage();
  page.on('pageerror', e => console.log('ERROR', String(e).slice(0, 300))); page.on('console', m => { if (['warning', 'error'].includes(m.type()) && !/GPU stall|KHR_parallel/.test(m.text())) console.log(m.type(), m.text().slice(0, 300)); });
  await page.addInitScript(([n, paseo]) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch {} if (paseo) window.MALKEVNIA_MEDIR = true; }, [op('nivel', 'ultra'), a.includes('--paseo')]);
  if (op('antes')) await page.addInitScript({ path: op('antes') });
  const u = new URL(a.find(x => /^https?:/.test(x))); u.searchParams.set('intro', '0');
  await page.goto(u.href, { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 180000 }); await page.evaluate(() => window.Malkevnia.preparada);
  const r = await page.evaluate(`(async () => { const M = window.Malkevnia; ${fs.readFileSync(a.filter(x => !/^https?:/.test(x))[0], 'utf8')}\n})()`);
  console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });

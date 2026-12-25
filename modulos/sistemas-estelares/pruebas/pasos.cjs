// node pasos.cjs [carpeta del módulo] [semilla…]: cuánto dura cada paso al montar un sistema por partes, y de qué línea sale (el `yield` del que arranca; los de los planetas salen como `planetas.js`). Sin semillas, los destinos.
// Un paso largo es una pieza que no cede: la imagen se para lo que dure. Aquí los mundos exóticos van registrados, como en la nave.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const T3 = path.join(__dirname, 'node_modules/three');
const [mod = 'sistemas-estelares', ...sem] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(require('./navegador.cjs')); const page = await b.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|software|GL Driver/i.test(m.text())) console.log('consola', m.text().slice(0, 300)); });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); }); await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  // cada yield dice de qué línea es
  for (const f of ['sistemas-estelares.js', 'estrellas.js', 'cielo.js', 'generador.js']) await page.route(new RegExp(`modulos/${mod}/${f.replace('.', '\\.')}`), (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(__dirname, 'modulos', mod, f), 'utf8').split('\n').map((l, i) => l.replace(/\byield;/g, `yield '${f.slice(0, 3)}:${i + 1}';`)).join('\n') }));
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?nave=1&exo=1&mod=${mod}&c=alta#malkevnia`); await page.waitForFunction(() => window.listo && visor.sistema, null, { timeout: 60000 });
  await page.evaluate(() => visor.stop());
  const r = await page.evaluate(async ([mod, sem]) => {
    const B = await import(`./modulos/${mod}/sistemas-estelares.js`);
    const semillas = sem.length ? sem : (await import(`./modulos/${mod}/destinos.js`)).DESTINOS.map((d) => d.semilla); const sal = [];
    for (const s of semillas) {
      const cielo = { value: null }, pasos = []; let spec; { const h = B.pasosDeSemilla(s); let t = performance.now(), r, de = 'generar'; for (;;) { r = h.next(); pasos.push([performance.now() - t, de]); de = r.value; if (r.done) break; t = performance.now(); } spec = r.value; }
      const g = B.pasosDelSistema(spec, { detail: 'media', planetDetail: spec.planetas.length > 9 ? 'media' : 'alta', planetResolucion: 1024, timeScale: 2, viewportHeight: 1440, cielo });
      let t = performance.now(), r, de = 'principio', n = 0; for (;;) { r = g.next(); const a = performance.now(); pasos.push([a - t, de]); de = r.value; if (r.done) break; if (++n % 8 === 0) await new Promise((q) => setTimeout(q)); t = performance.now(); }
      const f = B.pasosDelFondo(spec, { stars: 7000 }); de = 'fondo'; for (;;) { t = performance.now(); r = f.next(); pasos.push([performance.now() - t, de]); de = r.value; if (r.done) break; }
      await new Promise((r) => setTimeout(r, 40)); sal.push([s, pasos.map(([a, k]) => [+a.toFixed(1), k ?? 'planetas.js'])]);
    }
    return sal;
  }, [mod, sem]);
  const linea = {}; for (const [s, p] of r) { const o = [...p].sort((a, b) => b[0] - a[0]); console.log(s.padEnd(12), 'suma', p.reduce((x, y) => x + y[0], 0).toFixed(0).padStart(4), 'pasos', String(p.length).padStart(3), '· los más largos', o.slice(0, 7).map((x) => `${x[0]} (${x[1]})`).join('  ')); for (const [a, k] of p) { const L = linea[k] ??= [0, 0, 0]; L[0] += a; L[1]++; L[2] = Math.max(L[2], a); } }
  console.log('\npor sitio: suma, veces, el más largo'); for (const [k, v] of Object.entries(linea).sort((a, b) => b[1][0] - a[1][0]).slice(0, 24)) console.log(k.padEnd(12), v[0].toFixed(0).padStart(5), String(v[1]).padStart(4), v[2].toFixed(1).padStart(6));
  await b.close();
})();

// La memoria en un móvil (unificada/memoria.js): lo que ya está en la tarjeta se suelta, y si una visita se corta la siguiente entra ligera.
//   node humo/memoria.cjs http://localhost:8810/index.html [carpeta-de-fotos]
const { chromium, devices } = require('playwright'), fs = require('fs'), url = process.argv[2], fotos = process.argv[3]; if (fotos) fs.mkdirSync(fotos, { recursive: true });
let mal = 0; const dice = (bien, ...x) => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', ...x); };
// un iPhone no dice cuánta memoria tiene. `__tapar(true)`: como si se pasara a otra aplicación. Y se apunta lo que se suba vacío a la tarjeta: sería un letrero o un suelo en negro
const antes = ({ gigas, lienzos }) => {
  Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, get: () => gigas });
  let tapada = false; Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => tapada }); window.__tapar = v => { tapada = v; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); };
  window.__vacias = 0; const G = WebGL2RenderingContext.prototype, pide = G.getExtension; window.__perder = () => pide.call(window.Malkevnia.renderer.getContext(), 'WEBGL_lose_context').loseContext();   // sin pasar por despedida.js
  for (const k of ['texSubImage2D', 'texImage2D']) { const f = G[k]; G[k] = function (...a) { const s = a[a.length - 1]; if (s && typeof s === 'object' && 'width' in s && !s.width) window.__vacias++; return f.apply(this, a); }; }
  const P = HTMLCanvasElement.prototype, pedir = P.getContext; let van = 0;   // `lienzos`: a partir de cuántos no da más, solo en la primera visita
  if (lienzos && !localStorage.getItem('malkevnia.memoria.v1')?.includes('"desde":1')) P.getContext = function (t, ...a) { return t === '2d' && ++van > lienzos ? null : pedir.call(this, t, ...a); };
};
const leer = p => p.evaluate(() => {
  const M = window.Malkevnia, gl = M?.renderer.getContext(); let sueltas = 0; const vistas = new Set();
  M?.scene.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t?.isTexture && !vistas.has(t)) { vistas.add(t); const i = t.image; if (i && t.version && (i.data === null || i.width === 0) && Object.hasOwn(t, 'needsUpdate')) sueltas++; } } });
  return { sueltas, vacias: window.__vacias, lado: gl?.getParameter(gl.MAX_TEXTURE_SIZE), marca: JSON.parse(localStorage.getItem('malkevnia.memoria.v1')), aBordo: !!document.getElementById('start')?.hidden, sitio: location.hash, fallos: M?.failed };
});
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const movil = async (o = {}) => { const c = await b.newContext({ ...devices['Pixel 7'], viewport: { width: 390, height: 640 }, deviceScaleFactor: 1, locale: 'es-ES' }); await c.addInitScript(antes, o); return c; };
  // la primera vez en «medio», que es lo que le toca a un móvil: por software la nave se pondría sola en «bajo» y no se vería la diferencia
  const nivel = p => p.evaluate(() => import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href).then(m => m.ajustes().nombre));
  const abrir = async (c, { embarcar = true, hash = '', con = '' } = {}) => {
    const p = await c.newPage(), avisos = []; p.on('pageerror', e => avisos.push(e.message)); p.avisos = avisos; await p.goto(url + '?intro=0' + con + hash, { waitUntil: 'load' });
    await p.waitForFunction(() => window.Malkevnia?.preparada?.then, null, { timeout: 120000 }); await p.evaluate(() => window.Malkevnia.preparada.then(() => 1));
    if (embarcar) { await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 60000 }); } await p.waitForTimeout(2500); return p;
  };
  const cortar = async p => { const cdp = await p.context().newCDPSession(p), roto = new Promise(r => p.once('crash', r)); cdp.send('Page.crash').catch(() => {}); await roto; await p.close().catch(() => {}); };
  const manual = c => c.addInitScript(() => { if (!localStorage.getItem('malkevnia.rendimiento.v1')) localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'medio' })); });

  { // una visita normal suelta lo suyo, y salir o recargar no deja marca
    const c = await movil(); await manual(c); let p = await abrir(c), e = await leer(p); if (fotos) await p.screenshot({ path: fotos + '/normal.png' });
    dice(e.sueltas > 60 && !e.vacias && e.lado > 1024 && e.marca?.abierta && !e.marca.desde && await nivel(p) === 'medio', 'una visita normal suelta los dibujos que ya están en la tarjeta', JSON.stringify(e));
    await p.evaluate(() => window.__tapar(true)); e = await leer(p); dice(!e.marca?.abierta, 'en otra aplicación no hay marca', JSON.stringify(e.marca)); await p.evaluate(() => window.__tapar(false));
    await p.reload(); await p.waitForFunction(() => window.Malkevnia); e = await leer(p); dice(e.lado > 1024, 'recargar no es un corte', JSON.stringify(e.marca)); await p.goto('about:blank'); await p.close();

    // se corta: la siguiente, ligera, y las de esa semana también
    p = await abrir(c); await cortar(p); p = await abrir(c); e = await leer(p); if (fotos) await p.screenshot({ path: fotos + '/ligera.png' });
    dice(e.lado === 1024 && await nivel(p) === 'bajo' && e.sueltas > 40 && !e.vacias && !p.avisos.length && !e.fallos?.length, 'tras un corte, la visita va ligera', JSON.stringify(e), p.avisos.join(' · '));
    await p.goto('about:blank'); await p.close(); p = await abrir(c, { embarcar: false }); e = await leer(p); dice(e.lado === 1024, 'y la siguiente también', JSON.stringify(e.marca));
    await p.evaluate(() => { window.__antes = Date.now() - 8 * 864e5; }); await p.goto('about:blank'); await p.close();
    const q = await c.newPage(); await q.route('**/vacia', r => r.fulfill({ contentType: 'text/html', body: '' })); await q.goto(new URL('vacia', url).href); await q.evaluate(() => localStorage.setItem('malkevnia.memoria.v1', JSON.stringify({ desde: Date.now() - 8 * 864e5, abierta: false }))); await q.close();
    p = await abrir(c, { embarcar: false }); e = await leer(p); dice(e.lado > 1024 && !e.marca.desde, 'a la semana se vuelve a probar', JSON.stringify(e.marca)); await c.close();
  }
  for (const oculta of [true, false]) { // la tarjeta se reinicia: se vuelve a encender en el mismo sitio, y ligera si estaba a la vista
    const c = await movil(); await manual(c); const p = await abrir(c); await p.evaluate(() => window.Malkevnia.ir('sala=biblioteca')); await p.waitForTimeout(1500);
    if (oculta) await p.evaluate(() => window.__tapar(true));
    await p.evaluate(() => { window.__esta = 1; window.__perder(); }); await p.waitForTimeout(3000);
    if (oculta) { dice(await p.evaluate(() => window.__esta === 1), 'se reinicia la tarjeta en otra aplicación: espera a que se vuelva'); await p.evaluate(() => window.__tapar(false)); }
    const otra = await p.waitForFunction(() => !window.__esta && window.Malkevnia?.preparada, null, { timeout: 60000 }).then(() => true, () => false), e = await leer(p);
    dice(otra && /biblioteca/.test(e.sitio) && (e.lado === 1024) === !oculta, `y la nave se enciende desde cero, ${oculta ? 'normal' : 'ligera'}`, JSON.stringify(e)); await c.close();
  }
  { // el navegador no da más lienzos a media carga: empieza otra vez, ligera, y arranca
    const c = await movil({ lienzos: 60 }); await manual(c); const p = await abrir(c), e = await leer(p); dice(e.lado === 1024 && e.aBordo && !e.fallos?.length, 'sin más lienzos a media carga: empieza otra vez, ligera', JSON.stringify(e)); await c.close();
  }
  { // un Android con cinco núcleos o más pinta los lienzos en otro hilo (grabadora.js), que guarda los píxeles: también se sueltan
    const c = await movil(); await manual(c); const p = await abrir(c, { con: '&grabadora=1' }), e = await leer(p); if (fotos) await p.screenshot({ path: fotos + '/otro-hilo.png' });
    dice(e.sueltas > 60 && !e.vacias && !p.avisos.length && !e.fallos?.length, 'con los lienzos pintados en otro hilo, lo mismo', JSON.stringify(e), p.avisos.join(' · ')); await c.close();
  }
  { // con memoria de sobra no se suelta nada; en un ordenador, ni marca
    const c = await movil({ gigas: 8 }); await manual(c); const p = await abrir(c), e = await leer(p); dice(!e.sueltas && e.lado > 1024 && e.marca?.abierta, 'un móvil de 8 GB no suelta nada', JSON.stringify(e)); await c.close();
    const o = await b.newContext({ viewport: { width: 960, height: 540 } }); await o.addInitScript(antes, {}); const q = await abrir(o), d = await leer(q); dice(!d.sueltas && !d.marca, 'un ordenador, nada de esto', JSON.stringify(d)); await o.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); await b.close(); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

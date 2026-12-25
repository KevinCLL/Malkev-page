// Lo que dice la portada cuando la nave no puede arrancar: falta una pieza, el navegador no tiene 3D o es demasiado antiguo, o la conexión va muy despacio.
// En un ordenador, en un móvil y con el móvil tumbado, con EMBARCAR pulsado antes y sin pulsar. Al volver la pieza, REINTENTAR tiene que arrancarla.
//   node humo/averia.cjs http://localhost:8810/index.html carpeta-de-fotos
const { chromium } = require('playwright'), fs = require('fs'), url = process.argv[2], fotos = process.argv[3]; if (fotos) fs.mkdirSync(fotos, { recursive: true });
const PIEZAS = ['three/build/three.module.js', 'unificada/previo.js', 'unificada/compas.js', 'three/jsm/postprocessing/EffectComposer.js'];
const TAMANOS = { ordenador: { width: 1280, height: 720 }, movil: { width: 390, height: 844 }, tumbado: { width: 640, height: 360 } };
const con3d = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], sin3d = ['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer'];
let mal = 0; const dice = (bien, ...x) => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', ...x); };
const leer = p => p.evaluate(() => { const c = document.querySelector('#start .card'), t = s => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').trim(), g = document.querySelector('#go'), q = g.getBoundingClientRect(), k = c.getBoundingClientRect();
  return { texto: t('#start .card p'), boton: t('#go'), ocupado: g.getAttribute('aria-busy'), estado: t('#loadStatus'), barra: !!document.querySelector('#mk-carga'), aLaVista: q.top >= 0 && q.bottom <= innerHeight && q.width > 40, cabe: k.width <= innerWidth && c.scrollWidth <= c.clientWidth + 1 }; });
(async () => {
  for (const [args, casos] of [[con3d, PIEZAS], [sin3d, ['']]]) {
    const b = await chromium.launch({ args });
    for (const [n, viewport] of Object.entries(TAMANOS)) for (const pieza of n === 'ordenador' ? casos : casos.slice(0, 1)) for (const pulsa of [false, true]) {
      const c = await b.newContext({ viewport, hasTouch: n !== 'ordenador', isMobile: n !== 'ordenador' }), p = await c.newPage(); let falta = !!pieza;
      if (pieza) await p.route('**/' + pieza, r => falta ? setTimeout(() => r.abort().catch(() => {}), pulsa ? 1500 : 0) : r.continue());   // con EMBARCAR pulsado, falla después del clic
      if (pulsa) await p.addInitScript(() => { const mira = () => { const g = document.getElementById('go'); if (g?.getBoundingClientRect().width) { if (g.textContent === 'EMBARCAR') { g.click(); window.__dijo = g.textContent; } } else requestAnimationFrame(mira); }; requestAnimationFrame(mira); });
      await p.goto(url + '?intro=0&preset=bajo', { waitUntil: 'commit' });
      const sale = await p.waitForFunction(() => document.querySelector('#go')?.innerText.includes('REINTENTAR'), null, { timeout: 60000 }).then(() => true, () => false), e = await leer(p), rotulo = `${n}, ${pieza ? 'sin ' + pieza : 'sin 3D'}${pulsa ? ', con EMBARCAR pulsado' : ''}`, dijo = pulsa ? await p.evaluate(() => window.__dijo) : null;
      dice(sale && (pieza ? /Falta una pieza/ : /no puede dibujar/).test(e.texto) && !e.ocupado && !e.barra && e.aLaVista && e.cabe, rotulo, dijo ? `(al pulsarlo decía «${dijo}»)` : '', JSON.stringify(e));
      if (fotos && pulsa) await p.screenshot({ path: `${fotos}/${n}-${pieza ? 'pieza' : 'sin3d'}.png` });
      if (sale && pieza && n === 'ordenador' && !pulsa) { falta = false; await p.click('#go'); dice(await p.waitForFunction(() => window.Malkevnia, null, { timeout: 90000 }).then(() => true, () => false), rotulo + ': al volver la pieza, REINTENTAR arranca la nave'); }
      await c.close();
    }
    if (casos === PIEZAS) for (const [n, viewport] of Object.entries(TAMANOS)) {   // un Safari de antes de 2023: ni arranca ni avisa
      const p = await b.newPage({ viewport }); await p.addInitScript(() => { HTMLScriptElement.supports = undefined; }); await p.goto(url + '?intro=0&preset=bajo', { waitUntil: 'commit' });
      const sale = await p.waitForFunction(() => document.querySelector('#go')?.innerText.includes('REINTENTAR'), null, { timeout: 60000 }).then(() => true, () => false), e = await leer(p);
      dice(sale && /demasiado antiguo/.test(e.texto) && !e.ocupado && !e.barra && e.aLaVista && e.cabe, `${n}, navegador antiguo`, JSON.stringify(e)); if (fotos) await p.screenshot({ path: `${fotos}/${n}-viejo.png` }); await p.close();
    }
    if (casos === PIEZAS) {   // ni llega ni falla: a los 15 s lo dice, y sigue esperando
      const p = await b.newPage({ viewport: TAMANOS.ordenador }); let suelta; await p.route('**/' + PIEZAS[0], r => { suelta = () => r.continue(); });
      await p.goto(url + '?intro=0&preset=bajo', { waitUntil: 'commit' }); await p.waitForTimeout(16500); const e = await leer(p); dice(/va despacio/.test(e.estado) && e.boton !== 'REINTENTAR', 'una pieza que tarda', JSON.stringify(e));
      if (fotos) await p.screenshot({ path: `${fotos}/despacio.png` });
      suelta(); dice(await p.waitForFunction(() => window.Malkevnia, null, { timeout: 90000 }).then(() => true, () => false), 'y cuando llega, arranca'); await p.close();
    }
    await b.close();
  }
  console.log('RESULTADO:', mal ? `${mal} fallos` : 'todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

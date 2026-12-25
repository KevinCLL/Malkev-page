// node entra.cjs [tiempos]: qué hace la página desde que se pulsa la consola del puente hasta que se ve el sistema, en la nave entera: huecos entre imágenes, ratos con la página parada y en qué
// se van. PUERTOS=8932 (o antes:8941,ahora:8942, que va alternando), VECES=2 parejas de visitas, la primera con el perfil vacío y la segunda con lo que Chrome haya guardado. VENTANA=1: con ventana (en Windows,
// sin ella Chrome no enseña todos los fotogramas). La nave deja de dibujarse al embarcar: aquí interesa lo que viene después.
// node entra.cjs prisas: irse, pedir otro sistema (también con un enlace de la web) o dar con uno que no se deja montar cuando aún se está entrando. Tiene que acabar donde toca, y poder volver a abrirse.
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'), os = require('os'); const T3 = path.join(__dirname, 'node_modules/three'), E = process.env, modo = process.argv[2] || 'tiempos';
const abre = require('./navegador.cjs'), PUERTOS = (E.PUERTOS || '8932').split(',').map((p) => p.includes(':') ? p.split(':') : ['nave', p]);
async function aBordo(cx, puerto) {
  const page = cx.pages()[0] || await cx.newPage(), logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|404/.test(m.text())) logs.push(m.text().slice(0, 200)); });
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const f = path.join(T3, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  if (modo === 'prisas') await page.route(/sistemas-estelares\/cielo\.js/, async (r) => { const q = await r.fetch(); r.fulfill({ response: q, body: (await q.text()).replace(/(export function\* pasosDelFondo\([^\n]*\n)/, "$1  if (specOrOpts.seed === 'rota') { yield; throw new Error('a propósito'); }\n") }); });
  await page.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error('sin candado')); window.__ev = {}; for (const n of ['mode', 'modeready', 'loaded', 'start']) addEventListener('malkevnia:' + n, () => { __ev[n] = performance.now(); }); });
  await page.goto(`http://localhost:${puerto}/index.html?intro=0`); await page.waitForFunction(() => window.__ev?.loaded, null, { timeout: 170000 });
  await page.evaluate(() => document.getElementById('go').click()); await page.waitForFunction(() => __ev.start, null, { timeout: 30000 });
  await page.evaluate(() => { Malkevnia.teleport(62.6, 16.4, -Math.PI / 2); Malkevnia.setRender(() => {}); }); await page.waitForTimeout(+(E.CALMA || 4000));
  return { page, logs };
}
async function tiempos() {
  const dirs = {};
  for (let vez = 0; vez < +(E.VECES || 1) * 2; vez++) for (const [nombre, puerto] of (vez >> 1) % 2 ? [...PUERTOS].reverse() : PUERTOS) {
    if (vez % 2 === 0) dirs[puerto] = fs.mkdtempSync(path.join(os.tmpdir(), 'entra-'));
    const cx = await chromium.launchPersistentContext(dirs[puerto], { ...abre, headless: !E.VENTANA, viewport: { width: 800, height: 480 } }), { page, logs } = await aBordo(cx, puerto);
    const cdp = await cx.newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); await cdp.send('Profiler.start');
    const r = await page.evaluate(async () => {
      const paros = [], fotos = [], f = document.getElementById('fade'); let vivo = true, ult = performance.now(), foto = ult, cort = '0'; const c = new MessageChannel(); c.port1.onmessage = () => { const t = performance.now(); if (t - ult > 25) paros.push([ult, t - ult]); ult = t; if (vivo) c.port2.postMessage(0); }; c.port2.postMessage(0);
      const raf = (t) => { const o = (+getComputedStyle(f).opacity).toFixed(1); if (t - foto > 40) fotos.push([foto, t - foto, `(cortina ${cort}→${o})`]); foto = t; cort = o; if (vivo) requestAnimationFrame(raf); }; requestAnimationFrame(raf);
      const pausa = (n) => new Promise((r) => setTimeout(r, n)); await pausa(300); let t0 = 0; (function PULSA() { t0 = performance.now(); __nave.interact.find((i) => /Cartograf/.test(i.label)).run(); })();
      let abre = 0, llega = 0; while (!abre || !llega) { await pausa(4); const v = Malkevnia.sistemasEstelares.visor; if (!abre && __ev.modeready > t0 && f.style.opacity === '0') abre = performance.now(); if (!llega && v?.sistema?.time && !v.root.classList.contains('saltando')) llega = performance.now(); if (performance.now() - t0 > 40000) break; }
      await pausa(200); vivo = false; const l = (x) => x.filter(([t, d]) => t + d > t0).map(([t, d, q = '']) => `${d.toFixed(0)}@${(t - t0).toFixed(0)}${q}`).join(' ') || 'ninguno'; return { listo: __ev.modeready - t0, abre: abre - t0, llega: llega - t0, paros: l(paros), fotos: l(fotos) };
    });
    const { profile } = await cdp.send('Profiler.stop'), id = new Map(profile.nodes.map((n) => [n.id, n])), pad = new Map(); profile.nodes.forEach((n) => n.children?.forEach((c) => pad.set(c, n.id)));
    // una tarea: muestras seguidas en las que la página hace algo suyo
    let t = 0, t0 = null, ta = null; const tareas = [];
    profile.samples.forEach((q, i) => {
      const d = profile.timeDeltas[i] / 1000; t += d; const pila = []; for (let x = q; x != null; x = pad.get(x)) pila.push(id.get(x).callFrame); if (t0 === null && pila.some((x) => x.functionName === 'PULSA')) t0 = t;
      if (/^\((idle|program)\)$/.test(pila[0].functionName)) { ta = null; return; } if (!ta) tareas.push(ta = { t: t - d, d: 0, en: {} }); ta.d += d;
      for (const k of new Set(pila.slice(0, -1).map((x) => `${x.functionName || '·'} ${x.url.split('/').pop()}:${x.lineNumber + 1}`))) ta.en[k] = (ta.en[k] || 0) + d;
    });
    const ms = (x) => x.toFixed(0);
    console.log(`${nombre}, visita ${vez % 2 + 1} · abierta a los ${ms(r.listo)} ms, cortina ${ms(r.abre)}, a la vista ${ms(r.llega)}\n   huecos entre imágenes: ${r.fotos}\n   página parada: ${r.paros}`);
    if (E.PERFIL !== '0') for (const x of tareas.filter((x) => x.d > +(E.MIN || 25) && x.t > t0 - 5).slice(0, 8)) console.log(`     ${ms(x.d)} ms a los ${ms(x.t - t0)}: ` + Object.entries(x.en).sort((a, b) => b[1] - a[1]).slice(0, +(E.N || 9)).map(([k, v]) => `${k} ${ms(v)}`).join(' · '));
    if (logs.length) console.log('   errores', logs); await cx.close();
  }
}
async function prisas() {
  const b = await chromium.launch(abre), { page, logs } = await aBordo(await b.newContext({ viewport: { width: 800, height: 480 } }), PUERTOS[0][1]);
  const r = await page.evaluate(async () => {
    const pausa = (n) => new Promise((r) => setTimeout(r, n)), C = Malkevnia.sistemasEstelares, sal = [], esc = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
    const hasta = async (f, n = 30000) => { const t = performance.now(); while (!f()) { if (performance.now() - t > n) return false; await pausa(20); } return true; };
    const dentro = () => hasta(() => Malkevnia.modos.actual === 'sistema' && C.visor?.sistema?.time && !C.visor.root.classList.contains('saltando')), fuera = () => hasta(() => Malkevnia.modos.actual === 'nave' && !C.abierto && !document.querySelector('.mkv-carto') && getComputedStyle(document.getElementById('fade')).opacity === '0');
    const estado = () => ({ modo: Malkevnia.modos.actual, sistema: C.visor?.sistema?.spec.seed ?? null, visores: document.querySelectorAll('.mkv-carto').length, cajas: document.querySelectorAll('.mk-modo').length, obras: C.visor ? C.visor.scene.children.length : 0 });
    const vuelve = async () => { document.getElementById('panel')?.querySelector('button')?.click(); await pausa(300); C.abrir('crisol'); const bien = await dentro(), e = estado(); C.cerrar(); return bien && e.sistema === 'crisol' && e.visores === 1 && await fuera(); };
    const caso = async (nombre, sistema, f) => { const bien = await f(), e = estado(); sal.push([bien && e.sistema === sistema && e.visores === (sistema ? 1 : 0) && e.cajas === e.visores ? 'bien' : 'MAL ', nombre, e, 'y se vuelve a abrir: ' + (sistema ? (C.cerrar(), await fuera() && await vuelve()) : await vuelve())]); };
    for (const ms of [60, 130, 170, 220, 300, 420]) await caso(`Esc a los ${ms} ms`, ms < 100 ? 'margarita' : null, async () => { C.abrir('margarita'); await pausa(ms); esc(); return ms < 100 ? dentro() : fuera(); });          // a los 60 aún no hay visor que oiga la tecla
    for (const ms of [30, 180]) await caso(`pedir otro a los ${ms} ms`, 'kepler-22', async () => { C.abrir('margarita'); await pausa(ms); C.abrir('kepler-22'); return dentro(); });
    await caso('pedir el mismo a los 180 ms', 'margarita', async () => { C.abrir('margarita'); await pausa(180); C.abrir('margarita'); return dentro(); });
    await caso('cerrar entrando y pedir otro, seguido', 'winter', async () => { C.abrir('margarita'); await pausa(180); C.cerrar(); C.abrir('winter'); return dentro(); });
    await caso('de uno a otro con un enlace de la web', 'duna', async () => { C.abrir('margarita'); await dentro(); const t = performance.now(); await Malkevnia.ir('sistema-duna'); return performance.now() - t < 4000 && dentro(); });
    await caso('uno que no se deja montar', null, async () => { C.abrir('rota'); return await fuera() && hasta(() => /No se pudo abrir/.test(document.getElementById('panel').textContent) && !document.getElementById('panel').hidden, 3000); });
    return sal;
  });
  for (const x of r) console.log(...x.map((q) => typeof q === 'object' ? JSON.stringify(q) : q)); console.log('errores', logs); await b.close();
}
(modo === 'prisas' ? prisas() : tiempos()).catch((e) => { console.log('FALLO', e.message.slice(0, 600)); process.exit(1); });

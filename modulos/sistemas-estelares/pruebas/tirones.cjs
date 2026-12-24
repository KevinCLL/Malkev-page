// node tirones.cjs <semilla>[,<semilla>…]: qué se queda para después de la cortina en una visita entera (llegar, dar la vuelta, acercarse a cada clase de cuerpo, vista general y saltar al siguiente).
// Por fase: programas que se compilan o se dibujan por primera vez, texturas y búferes grandes que se suben, y lo que tarda el JS de cada fotograma (sin contar la tarjeta). MOD=carpeta · EXO=1 · C=alta
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: +(process.env.W || 220), height: +(process.env.H || 140) } }); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('error', m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype, o = {}, src = new WeakMap(), sh = new WeakMap(), usados = new WeakSet(); let act = null; window.__fase = 'carga 0';
    const E = window.__est = { comp: [], est: [], tex: [], buf: [], js: {} };
    for (const k of ['shaderSource', 'attachShader', 'linkProgram', 'useProgram', 'texImage2D', 'texStorage2D', 'texStorage3D', 'texImage3D', 'bufferData', 'bufferSubData', 'renderbufferStorageMultisample', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'readPixels', 'finish', 'getError', 'checkFramebufferStatus']) o[k] = G[k];
    const nombre = (p) => { const [v, f] = (sh.get(p) || []).map((s) => src.get(s)); return `${(/#define SHADER_TYPE (\S+)/.exec(f) || [])[1] || 'Raw'} ${(/#define SHADER_NAME (\S+)/.exec(f) || [])[1] || ''} ${f.length}/${v.length}`; };
    G.shaderSource = function (s, t) { src.set(s, t); return o.shaderSource.call(this, s, t); };
    G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return o.attachShader.call(this, p, s); };
    G.linkProgram = function (p) { E.comp.push({ fase: __fase, n: nombre(p), obj: window.__obj || '' }); return o.linkProgram.call(this, p); };
    G.useProgram = function (p) { act = p; return o.useProgram.call(this, p); };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function (...a) { if (act && !usados.has(act) && a[k === 'drawArrays' ? 2 : 1] > 0 && !(k.endsWith('Instanced') && a.at(-1) === 0)) { usados.add(act); E.est.push({ fase: __fase, n: nombre(act), obj: window.__obj || '', f: window.__nf }); } return o[k].apply(this, a); };
    const grande = (l, mb, que) => { if (mb > 0.2) l.push({ fase: __fase, mb: +mb.toFixed(2), que, f: window.__nf }); };
    G.texStorage2D = function (...a) { grande(E.tex, a[3] * a[4] * 4 / 1048576, `destino ${a[3]}×${a[4]}`); return o.texStorage2D.apply(this, a); };
    G.texStorage3D = function (...a) { grande(E.tex, a[3] * a[4] * a[5] * 4 / 1048576, `volumen ${a[3]}×${a[4]}×${a[5]}`); return o.texStorage3D.apply(this, a); };
    G.texImage2D = function (...a) { if (a.length > 6) grande(E.tex, a[3] * a[4] * 4 / 1048576, `imagen ${a[3]}×${a[4]}${a[8] ? ' con datos' : ''}`); return o.texImage2D.apply(this, a); };
    G.renderbufferStorageMultisample = function (...a) { grande(E.tex, a[1] * a[3] * a[4] * 4 / 1048576, `multimuestra ${a[1]}× ${a[3]}×${a[4]}`); return o.renderbufferStorageMultisample.apply(this, a); };
    G.bufferData = function (t, d, ...r) { grande(E.buf, (typeof d === 'number' ? d : d?.byteLength || 0) / 1048576, 'búfer ' + (window.__obj || '')); return o.bufferData.call(this, t, d, ...r); };
    G.bufferSubData = function (t, i, d, ...r) { grande(E.buf, (d?.byteLength || 0) / 1048576, 'retoque ' + (window.__obj || '')); return o.bufferSubData.call(this, t, i, d, ...r); };
    for (const k of ['readPixels', 'finish', 'getError', 'checkFramebufferStatus']) G[k] = function (...a) { const t = performance.now(), r = o[k].apply(this, a); E.esperas ||= {}; const q = E.esperas[__fase + ' · ' + k] ||= { n: 0 }; q.n++; return r; };
    window.__leer = o.readPixels;
    // un fotograma de verdad por paso, con su hora: se mide solo el JS y luego se espera a la tarjeta
    let t0 = 1000; const cola = []; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {}; const real = performance.now.bind(performance); let corre = 0; performance.now = () => t0 + corre;
    window.__nf = 0; window.__paso = (ms) => { t0 += ms; window.__nf++; const a = real(); for (const f of cola.splice(0)) f(t0); const d = real() - a; (E.js[__fase] ||= []).push(d); return d; }; window.__real = real;
  });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${process.env.MOD || 'sistemas-estelares'}&c=${process.env.C || 'alta'}${process.env.EXO ? '&exo=1' : ''}#${process.argv[2].split(',')[0]}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
  const pasos = (n, hasta) => page.evaluate(async ([n, hasta]) => { const gl = visor.renderer.getContext(), px = new Uint8Array(4); for (let i = 0; i < n; i++) { __paso(1000 / 60); gl.bindFramebuffer(gl.FRAMEBUFFER, null); __leer.call(gl, 0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); await new Promise((r) => setTimeout(r, 0)); if (hasta === 'cortina' && !visor.root.classList.contains('saltando')) return i; } return n; }, [n, hasta]);
  await page.evaluate(() => { const r = visor.renderer, rb = r.renderBufferDirect; r.renderBufferDirect = function (c, s, g, m, ob, gr) { window.__obj = [ob.type, ob.name, ob.parent?.name, ob.parent?.parent?.name, m.name || m.type].filter(Boolean).join('<'); const q = rb.call(this, c, s, g, m, ob, gr); window.__obj = ''; return q; }; });
  const fase = (f) => page.evaluate((f) => { window.__fase = f; }, f); const cargas = [];
  let n = 0; for (const s of process.argv[2].split(',')) {
    const ms = n ? await page.evaluate((s) => { window.__fase = 'carga ' + s; const a = __real(); visor.cargar(s); return __real() - a; }, s) : 0; const f = await pasos(3000, 'cortina'); cargas.push(`${s}: cargar() ${ms.toFixed(0)} ms, ${f} fotogramas de cortina`); n++;
    await fase(s + ' 1 llegada'); await pasos(240);
    await fase(s + ' 2 vuelta'); await page.evaluate(() => { visor.renderer.domElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7 })); dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 })); }); for (let i = 0; i < 24; i++) { await page.evaluate(() => { const c = visor.camera, b = visor.sistema.bodies[0]; const e = new c.position.constructor(0, 1, 0); const q = c.position.clone(); window.__cen ||= null; const T = window.__tgt = window.__tgt || q.clone(); c.rotateY(Math.PI / 12); }); await pasos(2); }
    const ids = await page.evaluate(() => { const v = new Set(), l = []; for (const b of visor.sistema.bodies) { const k = b.tipo + (b.datos?.clase || b.datos?.tipo || ''); if (!v.has(k) && b.tipo !== 'lagrange') { v.add(k); l.push([b.id, k]); } } return l.slice(0, 9); });
    for (const [id, k] of ids) { await fase(`${s} 3 ir a ${id} ${k}`); await page.evaluate((id) => visor.enfocar(id), id); await pasos(200); }
    await fase(s + ' 4 general'); await page.evaluate(() => visor.vistaGeneral()); await pasos(150);
  }
  const E = await page.evaluate(() => __est), r2 = (x) => Math.round(x * 100) / 100, tarde = (x) => !x.fase.startsWith('carga');
  console.log(cargas.join('\n')); console.log('compilados tarde:'); for (const p of E.comp.filter(tarde)) console.log('  ', p.fase, '·', p.n, '·', p.obj); console.log('estrenados tarde:'); for (const p of E.est.filter(tarde)) console.log('  ', p.fase, '·', p.n, '·', p.obj);
  console.log('texturas tarde:'); for (const p of E.tex.filter(tarde).slice(0, 60)) console.log('  ', p.fase, '·', p.mb, 'MB', p.que, 'f' + p.f); console.log('búferes tarde:'); for (const p of E.buf.filter(tarde).slice(0, 40)) console.log('  ', p.fase, '·', p.mb, 'MB', p.que, 'f' + p.f); console.log('esperas', JSON.stringify(E.esperas));
  for (const [f, t] of Object.entries(E.js)) { t.sort((a, b) => a - b); console.log('JS', f.padEnd(44), 'normal', r2(t[t.length >> 1]), 'p95', r2(t[Math.floor(t.length * 0.95)]), 'p99', r2(t[Math.floor(t.length * 0.99)]), 'peor', r2(t.at(-1)), 'de', t.length); }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

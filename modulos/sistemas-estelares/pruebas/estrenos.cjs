// node estrenos.cjs <semilla>[,<semilla>…] [carpeta]: cuántos programas se dibujan por primera vez en cada fotograma, con los ms que tarda en Windows cada sombreador (MS=ms.json, de medir.mjs).
// La tarjeta termina de preparar un programa cuando dibuja con él la primera vez: si en un fotograma se juntan muchos, da un tirón. Las piezas que se dibujan aquí no se pintan de verdad. SEG=12 · EXO=1 · C=alta
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const D = path.join(__dirname, 'direct3d/'), ms = fs.readFileSync(process.env.MS || D + 'd/ms.json', 'utf8'), fisgon = fs.readFileSync(D + 'fisgon.js', 'utf8'), [sem, mod = 'sistemas-estelares'] = process.argv.slice(2), semillas = sem.split(',');
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); const logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
  await page.addInitScript(`window.__ms = ${ms}; ${fisgon}`);
  await page.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(), usados = new WeakSet(); let act = null; window.__est = []; window.__fot = 0; window.__sinms = 0;
    const o = {}; for (const k of ['shaderSource', 'attachShader', 'linkProgram', 'useProgram']) o[k] = G[k];
    G.shaderSource = function (s, t) { src.set(s, t); return o.shaderSource.call(this, s, t); }; G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return o.attachShader.call(this, p, s); }; G.useProgram = function (p) { act = p; return o.useProgram.call(this, p); };
    const nombre = (p) => { const [, f] = (sh.get(p) || []).map((s) => src.get(s)); return `${(/#define SHADER_NAME (\S+)/.exec(f) || [])[1] || (/#define SHADER_TYPE (\S+)/.exec(f) || [])[1] || 'crudo'}/${f.length}`; };
    const raf = window.requestAnimationFrame.bind(window); let ult = -1, dentro = false; window.requestAnimationFrame = (f) => raf((t) => { if (t !== ult) { ult = t; __fot++; } dentro = true; try { f(t); } finally { dentro = false; } });
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function (...a) { if (act && !usados.has(act) && a[k === 'drawArrays' ? 2 : 1] > 0 && !(k.endsWith('Instanced') && a.at(-1) === 0)) { usados.add(act); __est.push({ f: dentro ? __fot : -1, t: performance.now(), n: nombre(act), tapa: !window.visor || visor.root.classList.contains('saltando') }); } };
  });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?mod=${mod}&c=${process.env.C || 'alta'}${process.env.EXO ? '&exo=1' : ''}#${semillas[0]}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 50 });
  for (const [i, s] of semillas.entries()) {
    const r = await page.evaluate(async ([s, i, seg]) => { const pausa = (n) => new Promise((r) => setTimeout(r, n)); const t0 = i ? performance.now() : 0; if (i) { __est.length = 0; visor.cargar(s); } while (visor.root.classList.contains('saltando') || !(visor.sistema.time > 0)) await pausa(5); const alza = performance.now() - t0; await pausa(seg * 1000);
      return { alza: Math.round(alza), est: __est.map((e) => ({ ...e, t: Math.round(e.t - t0) })) }; }, [s, i, +(process.env.SEG || 12)]);
    const g = new Map(); for (const e of r.est) if (e.f >= 0) { const l = g.get(e.f) || []; l.push(e); g.set(e.f, l); } const tras = [...g.values()].filter((l) => !l[0].tapa), peor = Math.max(0, ...tras.map((l) => l.length));
    console.log(`${s}: cortina ${r.alza} ms · ${r.est.length} estrenos, ${r.est.filter((e) => e.tapa).length} detrás de la cortina · después, como mucho ${peor} en un fotograma`);
    for (const l of [...g.values()].filter((l) => l.length > 1 || !l[0].tapa)) console.log(`   ${l[0].tapa ? 'cortina' : 'a la vista'} · a los ${l[0].t} ms · ${l.length} · ${l.map((e) => e.n).join(' ')}`.slice(0, 420));
  }
  console.log('sin ms de Windows:', await page.evaluate(() => { const m = new Set(); for (const q of __prog) if (__ms[q.hf] === undefined) m.add((/#define SHADER_NAME (\S+)/.exec(q.f) || [])[1] || q.hf); return [...m].join(' ') || 'ninguno'; }), logs.length ? JSON.stringify(logs.slice(0, 3)) : ''); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

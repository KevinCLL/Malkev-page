// node traza.cjs <carpeta del módulo> <semilla>[,<semilla>…]: qué hace por dentro el navegador al llegar a cada sistema (traza de Chrome). Pensado para Windows, donde se ve cuándo
// compila Direct3D y en qué hilo: si sale en CrGpuMain, la tarjeta no atiende a nadie mientras tanto. Lista lo que ocupa más de MIN=25 ms en cada hilo, con la hora desde que se levanta la cortina
// (negativo: detrás de ella). La semilla «cruza» es caer por el agujero de gusano del sistema anterior: node traza.cjs sistemas-estelares itaca,cruza. EXO=1 · PUNTO=1 dibuja un solo píxel · SEG=4 · CAT=a,b: más categorías · CRUDO=fichero: guarda la traza de la última llegada
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const E = process.env, [mod, sem] = process.argv.slice(2), MIN = +(E.MIN || 25), SEG = +(E.SEG || 4), categorias = ['__metadata', 'toplevel', 'gpu', 'gpu.angle', 'devtools.timeline', 'blink.user_timing', ...(E.CAT ? E.CAT.split(',') : [])];
  const browser = await chromium.launch(require('./navegador.cjs')); const page = await browser.newPage({ viewport: { width: +(E.W || 200), height: +(E.H || 130) } }); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(`window.__punto = ${!!E.PUNTO};`);
  await page.addInitScript(() => {
    if (__punto) { const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; } }
    window.__llega = async () => { while (!window.visor?.sistema || visor.root.classList.contains('saltando') || !visor.sistema.time) await new Promise((r) => setTimeout(r, 4)); performance.mark('cortina'); };
  });
  const urls = sem.split(','); let primera = true;
  for (const s of urls) {
    await browser.startTracing(page, { categories: categorias });
    if (primera) { await page.goto(`http://localhost:${process.env.PUERTO || 8931}/test.html?nave=1&mod=${mod}&c=${E.C || 'alta'}${E.EXO ? '&exo=1' : ''}#${s}`); await page.evaluate(() => __llega()); } else await page.evaluate(async (s) => {
      performance.mark('sale'); if (s !== 'cruza') { visor.cargar(s); return __llega(); }
      const de = visor.sistema.spec.seed; visor.cruzar(); while (visor.sistema.spec.seed === de) await new Promise((r) => setTimeout(r, 2)); performance.mark('al-otro-lado'); return __llega();
    }, s);
    await page.waitForTimeout(SEG * 1000); const buf = await browser.stopTracing(); if (E.CRUDO) fs.writeFileSync(E.CRUDO, buf); const ev = JSON.parse(buf.toString()).traceEvents;
    const hilos = new Map(), procesos = new Map(); for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); }
    const marca = ev.filter((e) => e.name === 'cortina').pop(), T0 = marca ? marca.ts : Math.min(...ev.filter((e) => e.ts).map((e) => e.ts)), sale = ev.filter((e) => e.name === 'sale').pop(), desde = sale ? sale.ts : 0;
    // las parejas B/E se juntan en sucesos con duración
    const pilas = new Map(), todos = []; for (const e of ev.filter((e) => e.ts).sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') todos.push({ ...e, dur: e.dur || 0 }); else if (e.ph === 'B') { if (!pilas.has(k)) pilas.set(k, []); pilas.get(k).push(e); } else if (e.ph === 'E') { const b = pilas.get(k)?.pop(); if (b) todos.push({ ...b, args: { ...b.args, ...e.args }, dur: e.ts - b.ts }); } }
    const otro = ev.filter((e) => e.name === 'al-otro-lado').pop();
    const utiles = todos.filter((e) => e.ts >= desde && e.ts < T0 + SEG * 1e6), de = (e) => hilos.get(e.pid + ':' + e.tid) || '?', ms = (x) => Math.round(x / 1000);
    console.log(`== ${s} · ${sale || primera ? `cortina a los ${ms(T0 - (sale ? sale.ts : Math.min(...utiles.map((e) => e.ts))))} ms` : ''} ${otro ? ` · sale por el otro lado a los ${ms(otro.ts - T0)}` : ''} · ${ev.length} sucesos`);
    const dx = utiles.filter((e) => /D3DCompile|CompileShader|compileToBinary|HLSL/i.test(e.name)); const por = {}; for (const e of dx) { const k = `${e.name} en ${de(e)}`; (por[k] ||= []).push(e); }
    for (const [k, l] of Object.entries(por)) console.log(`  ${k}: ${l.length}, ${ms(l.reduce((a, e) => a + e.dur, 0))} ms en total; los más largos: ${l.sort((a, b) => b.dur - a.dur).slice(0, 8).map((e) => `${ms(e.dur)}@${ms(e.ts - T0)}`).join(' ')}`);
    for (const h of ['CrGpuMain', 'CrRendererMain', 'Compositor', 'VizCompositorThread']) {
      const l = utiles.filter((e) => de(e) === h && e.dur >= MIN * 1000).sort((a, b) => a.ts - b.ts || b.dur - a.dur); if (!l.length) continue;
      // de cada parón, el suceso de más arriba y los de dentro que se llevan más de la mitad
      console.log(`  ${h}:`); let fin = 0; for (const e of l) { if (e.ts < fin) continue; fin = e.ts + e.dur; const dentro = l.filter((q) => q !== e && q.ts >= e.ts && q.ts + q.dur <= fin + 1).sort((a, b) => a.ts - b.ts || b.dur - a.dur); const texto = (q) => `${q.name}${q.args?.src_func ? ' ' + q.args.src_func : ''}${q.args?.data?.functionName ? ' ' + q.args.data.functionName : ''} ${ms(q.dur)}`; console.log(`    ${ms(e.dur)}@${ms(e.ts - T0)} ${[e, ...dentro.slice(0, 7)].map(texto).join(' > ').slice(0, 420)}`); }
    }
    const gpu = utiles.filter((e) => de(e) === 'CrGpuMain' && e.ts > T0 - 6e5 && e.ts < T0 + 1.5e6), suma = {}; for (const e of gpu) (suma[e.name] ||= [0, 0, 0]), suma[e.name][0] += e.dur, suma[e.name][1]++, suma[e.name][2] = Math.max(suma[e.name][2], e.dur);
    console.log('  CrGpuMain alrededor de la cortina (de −0,6 a 1,5 s): ' + Object.entries(suma).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14).map(([k, v]) => `${k} ${ms(v[0])} ms en ${v[1]} (${ms(v[2])})`).join(' · ')); primera = false;
  }
  await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

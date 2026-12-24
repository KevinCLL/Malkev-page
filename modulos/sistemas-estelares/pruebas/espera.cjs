// node espera.cjs <carpeta del módulo>…: cuánto se espera y dónde se para la página al entrar, al viajar, al volver y al cruzar un agujero de gusano, y en los segundos que siguen a la cortina.
// En Linux, con los ms que tarda en Windows cada sombreador (MS=ms.json, de medir.mjs; con cuatro hilos de compilación); en Windows, de verdad, y dice qué llamada para la página.
// ENTRA=itaca VIAJA=gargantua SEG=5 (cuánto se mira después de la cortina) · EXO=1 · C=alta
// MUDO=1 no dibuja nada: se ve solo lo que cuestan la página y los sombreadores. PUNTO=1 dibuja un solo píxel: cada sombreador se estrena y casi no cuesta (para Windows sin tarjeta).
// Sin ninguno de los dos, lo que se hornea no se pinta: aquí tarda segundos y en una tarjeta, milisegundos.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const D = path.join(__dirname, 'direct3d/'), windows = process.platform === 'win32', E = process.env, ENTRA = E.ENTRA || 'itaca', VIAJA = E.VIAJA || 'gargantua', SEG = +(E.SEG || 5);
  const espia = windows ? null : `window.__ms = ${fs.readFileSync(E.MS || D + 'd/ms.json', 'utf8')}; ${fs.readFileSync(D + 'fisgon.js', 'utf8')}`;
  for (const mod of process.argv.slice(2)) {
    const browser = await chromium.launch(require('./navegador.cjs'));
    const page = await browser.newPage({ viewport: { width: +(E.W || 200), height: +(E.H || 130) } }); const logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 200)); });
    await page.addInitScript(`window.__mudo = ${!!E.MUDO}; window.__punto = ${!!E.PUNTO};`);
    if (espia) await page.addInitScript(espia);
    else await page.addInitScript(() => {          // de verdad: cada llamada que hace esperar a la página más de 15 ms
      const G = WebGL2RenderingContext.prototype, l = G.linkProgram; window.__prog = []; window.__paron = []; window.__fase = 'carga'; G.linkProgram = function (p) { __prog.push(p); return l.call(this, p); };
      const quien = () => (new Error().stack || '').split('\n').slice(3).map((x) => /([\w.-]+\.js)[^:]*:(\d+)/.exec(x)).filter((m) => m && !/^three/.test(m[1])).slice(0, 2).map((m) => `${m[1]}:${m[2]}`).join('<');
      for (const k of ['getProgramParameter', 'getActiveUniform', 'getUniformLocation', 'getActiveAttrib', 'getAttribLocation', 'getProgramInfoLog', 'getShaderInfoLog', 'readPixels', 'getBufferSubData', 'clientWaitSync', 'getSyncParameter', 'checkFramebufferStatus', 'getError', 'finish', 'getParameter', 'getExtension']) { const f = G[k]; G[k] = function (...a) { const t = performance.now(), r = f.apply(this, a), d = performance.now() - t; if (d > 15) __paron.push({ t, ms: Math.round(d), que: k + (k === 'getProgramParameter' ? ' ' + ({ 0x91b1: 'listo', 0x8b82: 'LINK_STATUS', 0x8b86: 'ACTIVE_UNIFORMS', 0x8b89: 'ACTIVE_ATTRIBUTES' }[a[1]] || a[1]) : '') + ' ' + quien(), fase: '' }); return r; }; }
    });
    await page.addInitScript(() => {
      const G = WebGL2RenderingContext.prototype, vp = G.viewport; let cuadrado = false; G.viewport = function (x, y, w, h) { cuadrado = w === h && w >= 64; return vp.call(this, x, y, w, h); };
      if (__punto) { const { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; } }
      else for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = G[k]; G[k] = function (...a) { if (!cuadrado && !window.__mudo) return o.apply(this, a); }; }
      // tareas largas: todo lo que para la página más de 25 ms, con su hora
      window.__largas = []; let ult = performance.now(); const canal = new MessageChannel(); canal.port1.onmessage = () => { const t = performance.now(); if (t - ult > 25) __largas.push([Math.round(ult), Math.round(t - ult)]); ult = t; canal.port2.postMessage(0); }; canal.port2.postMessage(0);
      const raf = window.requestAnimationFrame.bind(window); window.__fot = []; const late = (t) => { __fot.push(t); raf(late); }; raf(late);
      window.__desde = 0; window.__corte = (hasta = 1e12) => { const l = __largas.filter(([t]) => t + 1 >= __desde && t < hasta), p = __paron.filter((q) => (q.t ?? 1e9) >= __desde && (q.t ?? 0) < hasta), f = __fot.filter((t) => t >= __desde && t < hasta), d = f.slice(1).map((t, i) => t - f[i]).sort((a, b) => b - a); return { peor: Math.max(0, ...l.map((q) => q[1])), largas: l.map((q) => `${q[1]}@${q[0] - Math.round(__desde)}`).slice(0, 14).join(' '), espera: p.reduce((a, q) => a + q.ms, 0), quien: p.sort((a, b) => b.ms - a.ms).slice(0, 5).map((q) => `${q.ms} ms @${Math.round(q.t - __desde)} ${q.que}`).join(' | '), fot: d.slice(0, 5).map(Math.round).join(' ') }; };
    });
    const cortina = () => page.evaluate(async () => { while (visor.root.classList.contains('saltando') || !visor.sistema.time) await new Promise((r) => setTimeout(r, 5)); return Math.round(performance.now() - __desde); });
    const cuenta = async (que, ms) => { const c = await page.evaluate(() => __corte()); console.log(`  ${que.padEnd(26)} ${ms} ms hasta verlo · peor parón ${c.peor} · esperando a la tarjeta ${c.espera} · ${c.largas}${windows && c.quien ? '\n      ' + c.quien : ''}`);
      await page.evaluate(() => { __desde = performance.now(); }); await page.waitForTimeout(SEG * 1000); const d = await page.evaluate(() => __corte()); console.log(`      en los ${SEG} s siguientes, peor parón ${d.peor} · esperando a la tarjeta ${d.espera} · fotogramas más largos ${d.fot} · ${d.largas}${windows && d.quien ? '\n      ' + d.quien : ''}`); };
    await page.goto(`http://localhost:8931/test.html?mod=${mod}&c=${E.C || 'alta'}${E.EXO ? '&exo=1' : ''}#${ENTRA}`); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 20 });
    if (windows) console.log('  ' + await page.evaluate(() => { const g = visor.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return `${g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)} · compila en segundo plano: ${g.getExtension('KHR_parallel_shader_compile') ? 'sí' : 'no'} · ${navigator.userAgent.match(/Chrome\/\S+/)}`; }));
    console.log(mod); await cuenta(`entrar en ${ENTRA}`, await cortina());
    const viaja = async (s, que) => { await page.evaluate((s) => { __desde = performance.now(); visor.cargar(s); }, s); await cuenta(que, await cortina()); };
    await viaja(VIAJA, `viajar a ${VIAJA}`); await viaja(ENTRA, `volver a ${ENTRA}`);
    const r = await page.evaluate(async () => { if (!visor.sistema.bodies.some((b) => b.destino)) return null; const s = visor.sistema.spec.seed, pausa = (n) => new Promise((r) => setTimeout(r, n)); __desde = performance.now(); visor.cruzar(); while (visor.sistema.spec.seed === s) await pausa(2); const caida = performance.now() - __desde, c = __corte(); __desde = performance.now(); while (visor.root.classList.contains('saltando') || !visor.sistema.time) await pausa(4); const velo = performance.now() - __desde; return { caida: Math.round(caida), c, velo: Math.round(velo), alSalir: __corte() }; });
    if (r) console.log(`  cruzar el agujero          caída ${r.caida} ms, peor parón cayendo ${r.c.peor} (${r.c.largas}) · al otro lado, ${r.velo} ms de espera · peor parón ${r.alSalir.peor} · esperando a la tarjeta ${r.alSalir.espera}${windows && r.c.quien ? '\n      ' + r.c.quien : ''}`);
    await page.waitForTimeout(2000); console.log('  programas', await page.evaluate(() => __prog.length), logs.length ? JSON.stringify(logs.slice(0, 3)) : '· sin errores'); await browser.close();
  }
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

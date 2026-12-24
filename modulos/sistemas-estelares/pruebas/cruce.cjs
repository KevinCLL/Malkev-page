// node cruce.cjs <carpeta del módulo> [semilla]: qué sombreadores se usan por primera vez al cruzar un agujero de gusano y cuándo, contado desde que se pulsa «cruzar».
// Imita lo que hace una tarjeta de verdad y aquí no pasa: la primera vez que se dibuja con cada programa, el controlador lo termina de preparar y la tarjeta no atiende a nadie
// (ESTRENO=ms para los que tienen bucles, por defecto 120; LISO=ms para los demás, 15). Lo que la página le pregunte mientras tanto espera a que acabe.
// Los sombreadores tardan en compilarse lo que en Windows (direct3d/d/ms.json; RITMO=0.8 los acorta) y usar uno antes de que esté para la página, como allí.
// HILOS=16: hilos de compilación (4) · MUDO=1 no dibuja nada, para que solo cuente la página · ANTES=crisol: por dónde se pasa primero · EXO=1 · C=alta · SEG=7 · TODO=1: la lista entera de estrenos
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const E = process.env, [mod, sem = 'itaca'] = process.argv.slice(2), D = path.join(__dirname, 'direct3d/'), SEG = +(E.SEG || 7);
  const browser = await chromium.launch(require('./navegador.cjs')), page = await browser.newPage({ viewport: { width: +(E.W || 200), height: +(E.H || 130) } }), logs = [];
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) logs.push(m.text().slice(0, 200)); });
  await page.addInitScript(`window.__mudo = ${!!E.MUDO}; window.__cfg = ${JSON.stringify({ bucle: +(E.ESTRENO || 120), liso: +(E.LISO || 15) })}; window.__ms = ${JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(E.MS || D + 'd/ms.json', 'utf8'))).map(([k, v]) => [k, v * +(E.RITMO || 1)])))}; window.__parar = true; window.__hilos = ${+(E.HILOS || 4)}; Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => __hilos }); ${fs.readFileSync(D + 'fisgon.js', 'utf8')}`);
  await page.addInitScript(() => {
    const G = WebGL2RenderingContext.prototype, ahora = () => performance.now(), nombres = new WeakMap(), frag = new WeakSet(), datos = new WeakMap(), usados = new WeakSet(), preguntados = new WeakSet();
    const R = window.__cruce = { t0: 0, estrenos: [], esperas: [], ocupada: 0, tramos: [], fase: '' }; let actual = null, dentro = 0;
    const o = {}; for (const k of ['createShader', 'shaderSource', 'attachShader', 'useProgram', 'getProgramParameter', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'getSyncParameter', 'fenceSync', 'linkProgram']) o[k] = G[k];
    const enlace = new WeakMap(); G.linkProgram = function (p) { enlace.set(p, ahora()); R.enlaces?.push([ahora() - R.t0, datos.get(p)?.n ?? '?', quien()]); return o.linkProgram.call(this, p); };
    G.createShader = function (t) { const s = o.createShader.call(this, t); if (t === 0x8b30) frag.add(s); return s; };
    G.shaderSource = function (s, t) {
      if (frag.has(s)) { const de = (x) => t.match(new RegExp(`#define ${x} (\\w+)`))?.[1] ?? '', tipo = de('SHADER_TYPE').replace(/^(Raw)?ShaderMaterial$/, '').replace(/^Mesh|Material$/g, ''), suyos = [...t.matchAll(/^[ \t]*uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(u[A-Z0-9]\w*|t[A-Z0-9]\w*)/gm)].slice(0, 3).map((m) => m[1]).join(','); nombres.set(s, { n: de('SHADER_NAME') || [tipo, suyos].filter(Boolean).join(' ') || '?', l: t.length, b: (t.match(/\bfor\s*\(/g) || []).length }); }
      return o.shaderSource.call(this, s, t);
    };
    G.attachShader = function (p, s) { if (frag.has(s)) datos.set(p, nombres.get(s)); return o.attachShader.call(this, p, s); };
    G.useProgram = function (p) { actual = p; return o.useProgram.call(this, p); };
    const quien = () => { const l = (new Error().stack || '').split('\n').slice(3).map((x) => /at (?:([\w.$]+) \()?.*?([\w.-]+\.js)[^:]*:(\d+)/.exec(x)).filter((m) => m && !/^three|^\(index/.test(m[2])).slice(0, 2).map((m) => `${m[2]}:${m[3]}`); return l.join('<'); };
    const espera = (que) => { const t = ahora(); if (R.ocupada > t + 0.5) { while (ahora() < R.ocupada); R.esperas.push([t - R.t0, ahora() - t, que]); } };
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) G[k] = function (...a) {
      if (actual && !usados.has(actual)) { usados.add(actual); const d = datos.get(actual) || { n: '?', b: 0, l: 0 }, t = ahora(), c = d.b ? __cfg.bucle : __cfg.liso, ini = Math.max(t, R.ocupada); R.ocupada = ini + c; R.tramos.push([ini - R.t0, c]); R.estrenos.push([t - R.t0, d.n, d.b, d.l, quien(), document.querySelector('.velo') ? +getComputedStyle(document.querySelector('.velo')).opacity : 0, enlace.get(actual) - R.t0]); }
      if (window.__mudo) return; const [, , w, h] = this.getParameter(this.VIEWPORT); if (w === h && w >= 64) return; return o[k].apply(this, a);
    };
    G.getProgramParameter = function (p, k) { if (k !== 0x91B1 && !preguntados.has(p)) { preguntados.add(p); espera('ACTIVE ' + (datos.get(p)?.n ?? '?') + ' ' + quien()); } return o.getProgramParameter.call(this, p, k); };
    G.getSyncParameter = function (s, k) { if (ahora() < R.ocupada) return this.UNSIGNALED; return o.getSyncParameter.call(this, s, k); };
    window.__pausa = (n) => new Promise((r) => setTimeout(r, n));
    window.__quieto = async (seg) => { while (!window.visor?.sistema || visor.root.classList.contains('saltando') || !visor.sistema.time) await __pausa(5); await __pausa(seg * 1000); };
  });
  const antes = E.ANTES ?? 'crisol'; await page.goto(`http://localhost:${E.PUERTO || 8931}/test.html?nave=1&mod=${mod}&c=${E.C || 'alta'}${E.EXO ? '&exo=1' : ''}#${antes || sem}`); await page.evaluate((s) => __quieto(s), +(E.QUIETO || 5));
  if (antes) await page.evaluate(([s, q]) => { visor.cargar(s); return __quieto(q); }, [sem, +(E.QUIETO || 5)]);
  const r = await page.evaluate(async (seg) => {
    const R = __cruce, s = visor.sistema.spec.seed; Object.assign(R, { t0: performance.now(), estrenos: [], esperas: [], tramos: [], enlaces: [] }); const ev = [], fot = []; let ult = performance.now(), vivo = true; const raf = (t) => { fot.push(t - R.t0); if (vivo) requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    visor.cruzar(); ev.push(['montado', performance.now() - R.t0]); while (visor.sistema.spec.seed === s) await __pausa(2); ev.push(['llega', performance.now() - R.t0]); while (visor.root.classList.contains('velando')) await __pausa(2); ev.push(['se ve', performance.now() - R.t0]); await __pausa(seg * 1000); vivo = false;
    const q = visor.sistema.spec; return { ev, sis: `${q.seed} · ${q.nombre} · ${q.estrellas.map((e) => e.clase + (e.flags.nebulosa ? '+' + e.flags.nebulosa : '')).join(', ')} · ${q.planetas.map((p) => p.tipo + (p.civilizacion ? ':' + p.civilizacion.nivel : '')).join(' ')}`, estrenos: R.estrenos, enlaces: R.enlaces, sin: __paron.filter((q) => q.t >= R.t0).map((q) => [q.t - R.t0, q.ms, q.que, (/^[ \t]*uniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(u[A-Z0-9]\w*)/m.exec(__prog[q.n].f) || [])[1] || '?']), esperas: R.esperas, tramos: R.tramos, fot };
  }, SEG);
  const n = (x) => Math.round(x); console.log(`${mod}: ${r.sis}`); console.log('  ' + r.ev.map(([k, t]) => `${k} ${n(t)} ms`).join(' · ')); const [, llega, seve] = r.ev.map((e) => e[1]);
  const fases = [['cayendo', 0, llega], ['tras la cortina', llega, seve], ['a la vista', seve, 1e9]];
  for (const [f, a, b] of fases) {
    const e = r.estrenos.filter((x) => x[0] >= a && x[0] < b), w = r.esperas.filter((x) => x[0] >= a && x[0] < b);
    // tramos seguidos con la tarjeta ocupada: mientras, no sale ninguna imagen nueva
    const tr = []; for (const [t, c] of r.tramos.filter((x) => x[0] >= a && x[0] < b)) { const u = tr[tr.length - 1]; if (u && t <= u[0] + u[1] + 1) u[1] = t + c - u[0]; else tr.push([t, c]); }
    console.log(`  ${f}: ${e.length} estrenos · la tarjeta ocupada ${tr.map(([t, c]) => `${n(c)}@${n(t)}`).join(' ') || '0'} · la página esperándola ${w.map(([t, c, q]) => `${n(c)}@${n(t)}`).join(' ') || '0'}`);
    if (E.TODO || f !== 'cayendo') for (const x of e) console.log(`      ${String(n(x[0])).padStart(6)} (enlazado ${n(x[6])}) ${x[1]} · ${x[2]} bucles · ${x[3]} letras · velo ${x[5]} · ${x[4]}`);
  }
  if (r.sin.length) console.log('  la página parada por usar uno que aún se compilaba: ' + r.sin.map(([t, ms, que, q]) => `${ms}@${n(t)} ${q}`).join(' · '));
  const largos = r.fot.slice(1).map((t, i) => [r.fot[i], t - r.fot[i]]).filter((q) => q[1] > 50); console.log(`  fotogramas de más de 50 ms: ${largos.map(([t, d]) => `${n(d)}@${n(t)}`).join(' ')}`);
  const tarde = r.enlaces.filter((x) => x[0] >= llega); console.log(`  programas mandados compilar: ${r.enlaces.length}, ${tarde.length} de ellos ya al otro lado`); for (const x of tarde) console.log(`      ${n(x[0])} ${x[1]} · ${x[2]}`);
  if (logs.length) console.log('  errores', JSON.stringify(logs.slice(0, 4))); await browser.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });

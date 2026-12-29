// fluidez.cjs · Lo que cuesta el panel del pasillo al pasear por la nave.
//   QUE=parejas node pruebas/fluidez.cjs URL_2.0               la misma nave, el mismo instante y la misma mirada, con el panel y sin él: ms por fotograma, hasta que la tarjeta acaba
//   QUE=paseo   node pruebas/fluidez.cjs URL_1.9.9 URL_2.0     el mismo paseo en las dos, de proa a popa y vuelta, parándose delante del panel: ritmo, tirones y trabajo de la página
//   NIVEL=bajo|medio|alto|ultra · MOVIL=1 (un Pixel 7) · VECES=3 · PASO=0.35 (metros por fotograma, sin reloj: para quien dibuja con el procesador; sin él, a paso de persona)
const { chromium, devices } = require('playwright'), { NIVEL = 'bajo', MOVIL, QUE = 'parejas', PASO } = process.env, VECES = +process.env.VECES || (QUE === 'paseo' ? 2 : 6), urls = process.argv.slice(2).filter(x => /^https?:/.test(x));
const CAMINO = [[57, 12], [52, 12], [37.5, 12], [37.5, 17], [37.5, 12.4], [27, 12.4], [27, 17], [27, 12], [21.6, 12.1], [13, 12], [21.4, 12.3], [26, 12], [26, 6.5], [27.4, 12], [37.5, 12], [37.5, 6.5], [38, 12], [56, 12]], PANEL = [21.6, 10.4];   // en metros; en el [21.6, 12.1] se para y lo mira
const dentroDeLaPagina = () => {
  const M = window.Malkevnia, ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  window.__camino = (C, P) => { const T = []; let s = 0; C.forEach(([x, z], i) => { if (i) s += Math.hypot(x - C[i - 1][0], z - C[i - 1][1]); T.push(s); }); return { largo: s, en: d => { let i = 1; while (i < T.length - 1 && T[i] < d) i++; const k = Math.min(1, Math.max(0, (d - T[i - 1]) / (T[i] - T[i - 1]))), a = C[i - 1], b = C[i], x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, mira = Math.hypot(x - P[0], z - P[1]) < 2.1; return { x, z, yaw: mira ? Math.atan2(-(P[0] - x), -(P[1] - z)) : Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) }; } }; };
  window.__pon = q => { const p = M.player; p.x = q.x; p.z = q.z; p.yaw = q.yaw; p.pitch = -0.04; };
  window.__paseo = async (C, P, paso) => {
    const c = window.__camino(C, P), I = []; let d = 0, y = c.en(0).yaw, antes = 0; window.__pon({ ...c.en(0), yaw: y }); await new Promise(r => setTimeout(r, 2500)); const g = M.renderer.getContext(), px = new Uint8Array(4), t0 = performance.now();
    await new Promise(fin => { const f = t => { const dt = antes ? (t - antes) / 1000 : 0; if (antes) I.push(t - antes); antes = t; const q = c.en(d); y += ang(q.yaw - y) * (paso ? 0.3 : 1 - Math.exp(-dt * 6)); window.__pon({ ...q, yaw: y }); d += paso || dt * 3; if (paso) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (d >= c.largo) fin(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return { I, ms: performance.now() - t0 };
  };
};
(async () => {
  const abre = async (url, aMano) => {
    const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
    const c = await b.newContext(MOVIL ? { ...devices['Pixel 7'], ...(process.env.DENSIDAD && { deviceScaleFactor: +process.env.DENSIDAD }), locale: 'es-ES' } : { viewport: { width: +process.env.ANCHO || 960, height: +process.env.ALTO || 540 }, locale: 'es-ES' }), p = await c.newPage(); p.on('pageerror', e => console.log('EXCEPCIÓN', e.message));
    await p.addInitScript(([n, m]) => {
      try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: n, dinamica: false })); } catch { /* sin almacenamiento */ }
      if (!m) return; const cola = new Map(), nat = requestAnimationFrame.bind(window), qui = cancelAnimationFrame.bind(window); let id = 0, mano = false; window.requestAnimationFrame = f => { if (!mano) return nat(f); cola.set(++id, f); return -id; }; window.cancelAnimationFrame = i => { if (i < 0) cola.delete(-i); else qui(i); };
      window.__mano = () => { mano = true; }; window.__uno = () => { const l = [...cola.values()]; cola.clear(); for (const f of l) f(performance.now()); };
    }, [NIVEL, aMano]);
    await p.goto(url + (url.includes('?') ? '&' : '?') + 'intro=0', { waitUntil: 'commit' }); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240000 }); await p.evaluate(() => window.Malkevnia.preparada); await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 60000 }); await p.waitForTimeout(4000); await p.evaluate(dentroDeLaPagina); return { b, c, p };
  };
  const orden = l => [...l].sort((a, b) => a - b), cuan = (l, q) => orden(l)[Math.min(l.length - 1, Math.floor(l.length * q))], media = l => l.reduce((a, b) => a + b, 0) / l.length, f2 = x => x.toFixed(2);
  if (QUE === 'parejas') {
    const { b, p } = await abre(urls.at(-1), true); console.log(await p.evaluate(() => { const M = Malkevnia, g = M.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), v = [g.drawingBufferWidth, g.drawingBufferHeight].join('×'), P = M.scene.getObjectByName('registros').parent; window.__panel = []; P.traverse(o => { if (o.isMesh) window.__panel.push([o, o.visible]); }); window.__mano(); return `${e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''} · ${v}`; }), '· nivel', NIVEL, MOVIL ? '· móvil' : '');
    const r = await p.evaluate(async ([C, P, veces]) => {
      const M = Malkevnia, c = window.__camino(C, P), g = M.renderer.getContext(), px = new Uint8Array(4), acaba = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px), pon = si => { for (const [o, v] of window.__panel) o.visible = si && v; }, I = M.renderer.info, L = [], respira = () => new Promise(r => setTimeout(r, 0));
      const sitios = []; for (let d = 0; d < c.largo; d += 2.4) sitios.push(c.en(d)); for (const [x, z] of [[21.6, 11.4], [21.6, 12.6], [23.4, 12], [19.6, 12], [26, 12.4], [16, 11.6], [33, 12], [12, 12], [47, 12]]) sitios.push({ x, z, yaw: Math.atan2(-(P[0] - x), -(P[1] - z)), panel: 1 });
      await new Promise(r => setTimeout(r, 300));
      for (const s of sitios) {
        window.__pon(s); for (let i = 0; i < 4; i++) { window.__uno(); acaba(); await respira(); } const con = [], sin = []; let dib = [0, 0], tri = [0, 0];
        for (let i = 0; i < veces * 2; i++) { const si = (i % 4 === 0 || i % 4 === 3); pon(si); I.autoReset = false; I.reset(); const t = performance.now(); window.__uno(); acaba(); (si ? con : sin).push(performance.now() - t); dib[+si] = I.render.calls; tri[+si] = I.render.triangles; I.autoReset = true; await respira(); }
        pon(true); L.push({ x: +s.x.toFixed(1), z: +s.z.toFixed(1), panel: !!s.panel, con, sin, dib: dib[1] - dib[0], tri: tri[1] - tri[0], todos: dib[1] });
      }
      return L;
    }, [CAMINO, PANEL, VECES]);
    const med = l => cuan(l, 0.5), min = l => orden(l)[0]; const saca = (n, l) => { const d = l.map(s => med(s.con) - med(s.sin)), e = Math.sqrt(media(d.map(x => (x - media(d)) ** 2)) / d.length); console.log(`${n.padEnd(34)} ${l.length} miradas · un fotograma ${f2(media(l.map(s => med(s.sin))))} ms sin el panel, ${f2(media(l.map(s => med(s.con))))} con él: ${media(d) >= 0 ? '+' : ''}${f2(media(d))} ± ${f2(e)} · en el mejor de cada una, ${f2(media(l.map(s => min(s.con) - min(s.sin))))} · dibujos de más ${f2(media(l.map(s => s.dib)))} de ${media(l.map(s => s.todos)).toFixed(0)}, triángulos ${media(l.map(s => s.tri)).toFixed(0)}`); };
    saca('el paseo entero', r.filter(s => !s.panel)); saca('donde sale el panel', r.filter(s => s.dib > 0)); saca('donde no sale', r.filter(s => !s.dib)); await b.close(); return;
  }
  const R = urls.map(() => []);
  for (let v = 0; v < VECES; v++) for (const i of (v % 2 ? [...urls.keys()].reverse() : [...urls.keys()])) {
    const { b, c, p } = await abre(urls[i], false), cdp = await c.newCDPSession(p).catch(() => null), mide = async () => { if (!cdp) return null; const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])); return [m.TaskDuration * 1000, m.ScriptDuration * 1000]; }; if (cdp) { await cdp.send('Performance.enable'); if (process.env.PERFIL) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); } }
    await p.evaluate(a => window.__paseo(...a), [CAMINO, PANEL, 1.4]);   // una vuelta rápida antes, para que nada se vea por primera vez mientras se mide
    if (process.env.PERFIL) await cdp.send('Profiler.start'); const a = await mide(), r = await p.evaluate(a => window.__paseo(...a), [CAMINO, PANEL, +PASO || 0]), z = await mide(), n = r.I.length, o = { fotogramas: n, media: +media(r.I).toFixed(2), mediana: +cuan(r.I, 0.5).toFixed(1), p95: +cuan(r.I, 0.95).toFixed(1), p99: +cuan(r.I, 0.99).toFixed(1), peor: +Math.max(...r.I).toFixed(0), mas25: r.I.filter(x => x > 25).length, mas50: r.I.filter(x => x > 50).length, ...(a && { pagina: +((z[0] - a[0]) / n).toFixed(3), guion: +((z[1] - a[1]) / n).toFixed(3) }) };
    if (process.env.PERFIL) { const { profile: P } = await cdp.send('Profiler.stop'), N = new Map(P.nodes.map(x => [x.id, x])), yo = new Map(); P.samples.forEach((s, k) => yo.set(s, (yo.get(s) || 0) + P.timeDeltas[k] / 1000)); const todo = x => (yo.get(x.id) || 0) + (x.children || []).reduce((s, h) => s + todo(N.get(h)), 0); let t = 0; const baja = x => { if (/modulos\/historia\//.test(x.callFrame.url)) { t += todo(x); return; } for (const h of x.children || []) baja(N.get(h)); }; baja(N.get(P.nodes[0].id)); o.historia = +(t / n).toFixed(4); }
    R[i].push(o); console.log(`${i ? '2.0  ' : '1.9.9'} ${JSON.stringify(o)}`); await b.close();
  }
  console.log(); for (const k of Object.keys(R[0][0])) console.log(k.padEnd(11), ...R.map((l, i) => `${i ? '2.0' : '1.9.9'} ${f2(media(l.map(x => x[k] || 0)))}`.padEnd(18)));
})().catch(e => { console.error('ERROR', e); process.exit(1); });

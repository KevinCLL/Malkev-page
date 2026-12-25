// Entrar en el viaje desde la nave: a qué hora llega cada fase, qué trozos paran la página más de 50 ms, cuánto cuesta subir cada imagen y qué llamadas a la tarjeta hacen esperar.
//   node entrada.cjs <url de una nave> [url de otra para comparar] [--veces 3] [--frenar 1] [--preset bajo]
// Varias naves se miden alternándolas en la misma tanda, porque los tiempos de la máquina cambian solos. Sin tarjeta, lo que vale es lo que para la página, no lo que tarda la tarjeta.
const { chromium } = require('playwright');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv.splice(i, 2)[1]; };
const veces = +arg('veces', 3), frenar = +arg('frenar', 1), preset = arg('preset', 'bajo'), urls = process.argv.slice(2);
const mediana = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
async function una(b, url) {
  const cx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await cx.newPage(), fallos = [];
  p.on('pageerror', (e) => fallos.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') fallos.push(m.text().slice(0, 160)); });
  await p.addInitScript((preset) => {
    Element.prototype.requestPointerLock = () => {};                       // con el ratón cogido, Chromium sin ventana inventa miles de movimientos por segundo
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* */ }
    window.__largas = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__largas.push([e.startTime, e.duration]); }).observe({ type: 'longtask' });
    window.__subidas = []; window.__lentas = []; const G = WebGL2RenderingContext.prototype;
    for (const n of Object.getOwnPropertyNames(G)) { const d = Object.getOwnPropertyDescriptor(G, n); if (typeof d.value !== 'function' || n === 'constructor') continue; const de = d.value; G[n] = function (...a) { const t = performance.now(), r = de.apply(this, a), ms = performance.now() - t; if (ms >= 15) window.__lentas.push([t, ms, n, (new Error().stack.split('\n').slice(2).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).filter((l) => !/unificada\/|entrada\.cjs|eval/.test(l)).filter((l, i, q) => i < 1 || /universo-3d|fenomenos/.test(l)).slice(0, 3).join(' < '))]); return r; }; }
    for (const n of ['texImage2D', 'texSubImage2D']) { const de = G[n]; G[n] = function (...a) { const t = performance.now(), r = de.apply(this, a), c = a[a.length - 1]; if (c instanceof HTMLCanvasElement) window.__subidas.push([t, performance.now() - t, c.width + '×' + c.height]); return r; }; }
  }, preset);
  await p.goto(url + (url.includes('?') ? '&' : '?') + 'intro=0', { waitUntil: 'load' });
  await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 120000 });
  await p.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise((r) => setTimeout(r, 100000))]));
  await p.click('#go'); await p.waitForTimeout(3000);
  if (frenar > 1) await (await cx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: frenar });
  const r = await p.evaluate(async () => {
    const t0 = performance.now(); window.Malkevnia.openUniverse('izaro');
    while (!performance.getEntriesByName('universo:listo').length && performance.now() - t0 < 90000) await new Promise((r) => setTimeout(r, 50));
    while (!window.Malkevnia.modos.instancia?.isRunning?.() && performance.now() - t0 < 90000) await new Promise((r) => setTimeout(r, 10));
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); const visto = Math.round(performance.now() - t0);   // tres fotogramas: el primero ya está en la pantalla
    const marcas = performance.getEntriesByType('mark').filter((m) => m.name.startsWith('universo:')).map((m) => [m.name.slice(9), Math.round(m.startTime - t0)]), fin = marcas.find((m) => m[0] === 'listo')?.[1] ?? 1e9;
    const dentro = (l) => l.map(([t, ...x]) => [Math.round(t - t0), ...x]).filter((x) => x[0] >= 0 && x[0] < fin);
    return { marcas, visto, largas: dentro(window.__largas).map((x) => [x[0], Math.round(x[1])]), subidas: dentro(window.__subidas).map((x) => [x[0], +x[1].toFixed(1), x[2]]), lentas: dentro(window.__lentas).map((x) => [x[0], Math.round(x[1]), x[2], x[3]]) };
  });
  await cx.close(); return { ...r, fallos };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), todo = urls.map(() => []);
  for (let v = 0; v < veces; v++) for (let i = 0; i < urls.length; i++) {
    const r = await una(b, urls[i]); todo[i].push(r);
    console.log(`\n${urls[i]} · visita ${v + 1}\n  fases    ${r.marcas.map((m) => m.join(' ')).join(' · ')} · se ve ${r.visto}\n  parones  ${r.largas.map((l) => `${l[1]} ms a los ${l[0]}`).join(' · ') || 'ninguno'}\n  imágenes ${r.subidas.map((s) => `${s[2]} ${s[1]} ms a los ${s[0]}`).join(' · ') || 'ninguna'}\n  llamadas ${r.lentas.map((l) => `${l[2]} ${l[1]} ms a los ${l[0]} (${l[3]})`).join('\n           ') || 'ninguna de 15 ms'}${r.fallos.length ? '\n  FALLOS ' + r.fallos.join(' | ') : ''}`);
  }
  console.log('\nMedianas'); urls.forEach((u, i) => console.log(`  ${u}  listo ${mediana(todo[i].map((r) => r.marcas.find((m) => m[0] === 'listo')?.[1] ?? 1e9))} ms · se ve ${mediana(todo[i].map((r) => r.visto))} ms · peor parón ${mediana(todo[i].map((r) => Math.max(0, ...r.largas.map((l) => l[1]))))} ms · parados ${mediana(todo[i].map((r) => r.largas.reduce((a, l) => a + l[1], 0)))} ms en total`));
  await b.close();
})();

// Quién ocupa el hilo de la página mientras la nave carga: milisegundos propios de cada módulo, y las funciones que más gastan del que se pida.
//   node quien-carga.mjs <nave> [módulo del que ver las funciones] [veces]
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const S = process.env.S || '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad', MED = process.env.MEDIDOR || path.join(S, 'detras/medidor/carga'), [, , nave, mira = 'camarote', veces = '3'] = process.argv;
const { servir } = await import(pathToFileURL(path.join(MED, 'servidor.mjs'))), { chromium } = createRequire('/opt/')('playwright');
await servir(nave, 4990); const T = [], F = [], med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
for (let v = 0; v < +veces; v++) {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'] }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage(), c = await p.context().newCDPSession(p);
  await p.addInitScript(() => { window.__punto = true; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); } catch { /* */ } }); await p.addInitScript({ path: path.join(MED, 'sonda.js') });
  await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(S, 'cdn/three', new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('Profiler.start');
  await p.goto('http://localhost:4990/index.html?intro=0', { waitUntil: 'commit' }); await p.waitForFunction(() => window.__sonda.h.loaded, null, { timeout: 200e3 });
  const { profile: P } = await c.send('Profiler.stop'), fases = await p.evaluate(() => (Malkevnia.diagnostico?.arranque || []).map((f) => [f.fase.trim(), f.desde, f.ms || 0]));
  const N = new Map(P.nodes.map((n) => [n.id, n])), padre = new Map(); for (const n of P.nodes) for (const h of n.children || []) padre.set(h, n.id);
  const de = (u) => (/three/.test(u) ? 'three' : (u.match(/modulos\/([\w-]+)/) || u.match(/(unificada\/[\w-]+)/) || [])[1] || (u ? u.split('/').pop().split('?')[0].slice(0, 30) : ''));
  // el tiempo de three y el de las funciones del navegador van a cuenta del módulo que las llama
  const dueno = new Map(), quien = (id) => { if (dueno.has(id)) return dueno.get(id); const n = N.get(id), m = de(n.callFrame.url), pa = padre.get(id); const q = m && m !== 'three' && !/^(unificada\/(previo|listos|lienzos|adelanto|siesta)|sonda)/.test(m) ? m : pa ? quien(pa) : m || n.callFrame.functionName; dueno.set(id, q); return q; };
  const t = new Map(), f = new Map(); P.samples.forEach((id, i) => { const d = (P.timeDeltas[i + 1] ?? 0) / 1000, q = quien(id), n = N.get(id); if (/^\((idle|program|garbage collector|root)\)$/.test(n.callFrame.functionName)) { const k = n.callFrame.functionName; t.set(k, (t.get(k) || 0) + d); return; } t.set(q, (t.get(q) || 0) + d);
    if (q === mira) { let x = id, k = null; for (; x; x = padre.get(x)) { const m = N.get(x); if (de(m.callFrame.url) === mira) { k = `${m.callFrame.functionName || 'λ'}:${m.callFrame.lineNumber + 1}`; break; } } const h = x !== id ? ` → ${n.callFrame.functionName || 'λ'}` : ''; k += h; f.set(k, (f.get(k) || 0) + d); } });
  T.push(t); F.push(f); const x = Object.fromEntries(fases.map(([a, d, m]) => [a, d + m])); console.log(`carga ${v + 1}: módulos a los ${(x['módulos'] / 1000).toFixed(2)} · camarote ${(x.camarote / 1000).toFixed(2)} · máquinas ${(x['sala-maquinas'] / 1000).toFixed(2)} · recreativas ${(x.recreativas / 1000).toFixed(2)}`); await b.close();
}
const claves = [...new Set(T.flatMap((t) => [...t.keys()]))].map((k) => [k, med(T.map((t) => t.get(k) || 0))]).sort((a, b) => b[1] - a[1]); console.log('\nmilisegundos de la página hasta que están montados los módulos (mediana):'); for (const [k, m] of claves.slice(0, 30)) console.log(`  ${m.toFixed(0).padStart(6)}  ${k}`);
const fs = [...new Set(F.flatMap((t) => [...t.keys()]))].map((k) => [k, med(F.map((t) => t.get(k) || 0))]).sort((a, b) => b[1] - a[1]); console.log(`\n${mira}, por funciones:`); for (const [k, m] of fs.slice(0, 45)) console.log(`  ${m.toFixed(1).padStart(6)}  ${k}`);
process.exit(0);

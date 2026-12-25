// Cuántas órdenes de lienzo 2D da cada módulo mientras la nave carga, y qué lienzos se las llevan. La grabadora las apunta y las repite en otro hilo: cada una cuesta dos veces.
//   node ordenes-2d.mjs <nave> [módulo del que ver los lienzos]
import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const S = process.env.S || '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad', MED = process.env.MEDIDOR || path.join(S, 'detras/medidor/carga'), [, , nave, mira = 'camarote'] = process.argv;
const { servir } = await import(pathToFileURL(path.join(MED, 'servidor.mjs'))), { chromium } = createRequire('/opt/')('playwright');
await servir(nave, 4991);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'] }), p = await (await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage();
await p.addInitScript(() => {
  window.__punto = true; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); } catch { /* */ }
  Error.stackTraceLimit = 30; const L = (window.__lienzos2d = []), de = new WeakMap(), C = CanvasRenderingContext2D.prototype, g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = g.call(this, k, ...a); if (k === '2d' && c && !de.has(c)) { const q = (new Error().stack || '').split('\n').slice(2).map((l) => l.match(/(?:modulos\/([\w-]+)|(unificada))\/(?:[\w-]+\/)*([\w.-]+\.js):(\d+)/)).filter((m) => m && !/^(lienzos|previo|grabadora|listos)/.test(m[3])); const x = { m: q[0] ? q[0][1] || q[0][2] : '?', q: q.slice(0, 3).map((m) => `${m[3]}:${m[4]}`).join(' ← '), c: this, n: 0, k: {} }; de.set(c, x); L.push(x); } return c; };
  for (const k of Object.getOwnPropertyNames(C)) { const d = Object.getOwnPropertyDescriptor(C, k); if (k === 'constructor' || k === 'canvas' || !d.configurable) continue;
    if (typeof d.value === 'function') C[k] = function (...a) { const x = de.get(this); if (x) { x.n++; x.k[k] = (x.k[k] || 0) + 1; } return d.value.apply(this, a); };
    else if (d.set) Object.defineProperty(C, k, { ...d, set(v) { const x = de.get(this); if (x) { x.n++; x.k[k] = (x.k[k] || 0) + 1; } d.set.call(this, v); } }); }
});
await p.addInitScript({ path: path.join(MED, 'sonda.js') });
await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(S, 'cdn/three', new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
await p.goto('http://localhost:4991/index.html?intro=0', { waitUntil: 'commit' }); await p.waitForFunction(() => window.__sonda.h.loaded, null, { timeout: 200e3 }); await p.waitForTimeout(300);
const R = await p.evaluate(() => window.__lienzos2d.map((x) => ({ m: x.m, q: x.q, w: x.c.width, h: x.c.height, n: x.n, k: x.k })));
const M = new Map(); for (const x of R) { const y = M.get(x.m) || M.set(x.m, { l: 0, n: 0, k: {} }).get(x.m); y.l++; y.n += x.n; for (const k in x.k) y.k[k] = (y.k[k] || 0) + x.k[k]; }
const mejores = (k, n) => Object.entries(k).sort((a, c) => c[1] - a[1]).slice(0, n).map(([a, c]) => `${a} ${c}`).join(' · ');
console.log(`órdenes en total: ${R.reduce((a, x) => a + x.n, 0)}`); for (const [m, y] of [...M].sort((a, c) => c[1].n - a[1].n)) console.log(`${String(y.n).padStart(8)}  ${m.padEnd(20)} ${y.l} lienzos · ${mejores(y.k, 6)}`);
console.log(`\n${mira}:`); for (const x of R.filter((x) => x.m === mira).sort((a, c) => c.n - a.n).slice(0, 25)) console.log(`${String(x.n).padStart(8)}  ${x.w}×${x.h}  ${x.q} · ${mejores(x.k, 5)}`);
await b.close(); process.exit(0);

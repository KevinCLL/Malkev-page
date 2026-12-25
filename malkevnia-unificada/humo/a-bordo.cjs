// a-bordo.cjs · ¿Qué compila Chrome para sus propios dibujos recién embarcado, y qué lienzo se lo pide?
//
// No son los sombreadores de three: son los programas con los que pinta los lienzos 2D y los paneles de HTML. Mientras compila uno no salen
// fotogramas, aunque la página esté libre. Lo que se pinta una vez lo pinta el procesador (`willReadFrequently: true`); aquí se ve lo que se escapa.
//
//   xvfb-run -a -s "-screen 0 1400x900x24" node humo/a-bordo.cjs <nave construida> [carpeta por encima|-] [segundos=8] [traza.json]
//
// Tiene que ser un Chrome con ventana: el que va sin ella no enseña nada de esto. Las recreativas suelen adelantar trabajo durante la carga;
// aquí se las hace esperar al embarque, que es el peor caso. TODO=1 cuenta también los de la carga. THREE=<carpeta> y LETRAS=<carpeta con
// nave.css y woff2/> sirven three y las letras desde el disco. Los milisegundos son de una máquina sin tarjeta: valen para comparar.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [base, encima = '-', mira = 8, salida] = process.argv.slice(2), tipos = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const antes = () => {
  /* TARDE: las recreativas no se adelantan durante la carga, el peor caso */ { const ri = window.requestIdleCallback, espera = []; let ya = false; window.requestIdleCallback = (f, o) => { if (ya) return ri(f, o); espera.push([f, o]); return 0; }; addEventListener('malkevnia:start', () => { ya = true; for (const [f, o] of espera) ri(f, o); }); }
  Element.prototype.requestPointerLock = function () {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'bajo', dinamica: false })); } catch {}
  const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
  G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {};
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
  // quién pinta en lienzos de la tarjeta
  const P = CanvasRenderingContext2D.prototype, de = new WeakMap(), s = (window.__pinta = { bordo: false, l: [] }), pila = () => { const m = new Error().stack.split('\n').slice(3).map(x => x.match(/\/(modulos\/[^:)?]+|unificada\/[^:)?]+|integracion\.js|index\.html|universo-3d\/[^:)?]+)[^:]*:(\d+)/)).filter(Boolean).map(m => m[1].replace('modulos/', '') + ':' + m[2]); return [...new Set(m)].slice(0, 3).join(' ← '); };
  const nat = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const nuevo = t === '2d' && !de.has(this), c = nat.call(this, t, ...a); if (nuevo && c) de.set(this, { w: this.width, h: this.height, cpu: !!c.getContextAttributes?.().willReadFrequently, en: pila(), ops: new Map(), n: 0 }); return c; };
  addEventListener('malkevnia:start', () => { s.bordo = true; s.t0 = performance.now(); });
  for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (typeof d.value !== 'function' || !/^(fill|stroke|clear|draw|put|clip)/.test(k)) continue; const o = d.value; P[k] = function (...a) {
    const c = de.get(this.canvas); if (c && !c.cpu) { const f = this.fillStyle, q = `${k}${/fill/.test(k) ? (typeof f === 'string' ? '' : '·' + f.constructor.name.replace('Canvas', '')) : ''}${/Text/.test(k) ? '·' + this.font.replace(/"/g, '').slice(0, 24) : ''}${this.shadowBlur ? '·sombra' : ''}${this.globalCompositeOperation !== 'source-over' ? '·' + this.globalCompositeOperation : ''}`;
      if (!s.bordo) c.antes = (c.antes || 0) + 1; else { c.n++; if (!c.ops.has(q)) { c.ops.set(q, performance.now() - s.t0); if (!c.puesto) { c.puesto = 1; c.quien = pila(); s.l.push(c); } performance.mark(`pinta ${c.w}x${c.h} ${c.en.split(' ')[0]} ${q}`); } } }
    return o.apply(this, a); }; }
};
(async () => {
  const srv = http.createServer((q, r) => { const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname); let f = encima !== '-' ? path.join(encima, rel) : ''; if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(base, rel); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); }); }).listen(0); await new Promise(r => srv.on('listening', r));
  const b = await chromium.launch({ headless: false, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' })).newPage(); p.on('pageerror', e => console.log('ERROR', e.message));
  const deCasa = (url, f, tipo) => p.route(url, r => r.fulfill({ path: f(new URL(r.request().url()).pathname), contentType: tipo, headers: { 'access-control-allow-origin': '*' } })), { THREE, LETRAS } = process.env;
  if (THREE) await deCasa('https://cdn.jsdelivr.net/npm/three@0.160.0/**', u => path.join(THREE, u.replace('/npm/three@0.160.0/', '')), 'text/javascript');
  if (LETRAS) { await deCasa(/fonts\.googleapis\.com/, () => path.join(LETRAS, 'nave.css'), 'text/css'); await deCasa(/fonts\.gstatic\.com/, u => path.join(LETRAS, 'woff2', u.slice(1).replace(/\//g, '__')), 'font/woff2'); }
  await p.route(/malkevnia\.com/, r => r.abort());
  const CAT = ['toplevel', 'gpu', 'viz', 'skia.gpu', 'disabled-by-default-skia.shaders', 'blink.user_timing'], TODO = process.env.TODO;
  if (TODO) await b.startTracing(p, { categories: CAT });
  await p.addInitScript(antes); if (TODO) await p.addInitScript(() => performance.mark('px-carga')); await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?intro=0`, { waitUntil: 'load' }); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 90000 }); const lista = await p.evaluate(async () => { await Malkevnia.preparada; return performance.now(); }); console.log('lista a los', (lista / 1000).toFixed(1), 's'); await p.waitForTimeout(1200);
  if (!TODO) await b.startTracing(p, { categories: CAT });
  const l = await p.evaluate(async (mira) => { performance.mark('px-abre'); document.getElementById('go').click(); await new Promise(r => setTimeout(r, mira * 1000)); performance.mark('px-fin'); return __pinta.l.map(c => ({ ...c, ops: [...c.ops] })); }, +mira);
  const crudo = (await b.stopTracing()).toString(); if (salida) fs.writeFileSync(salida, crudo); const ev = JSON.parse(crudo).traceEvents;
  console.log('\nLienzos que pinta la tarjeta a bordo:'); for (const c of l) console.log(`  ${c.w}×${c.h} creado en ${c.en}\n      pinta ${c.quien} · ${c.n} llamadas (antes de embarcar, ${c.antes || 0}) · ${c.ops.map(([k, t]) => `${k} (${Math.round(t)})`).join(', ').slice(0, 700)}`);
  const T1 = ev.filter(e => e.name === 'px-abre').at(-1).ts, pilas = new Map(), t = []; for (const e of ev.filter(e => e.ts).sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid, q = pilas.get(k) || pilas.set(k, []).get(k); if (e.ph === 'X') t.push({ a: e.ts, b: e.ts + (e.dur || 0), n: e.name, k }); else if (e.ph === 'B') q.push(e); else if (e.ph === 'E' && q.length) { const b = q.pop(); t.push({ a: b.ts, b: e.ts, n: b.name, k }); } }
  const c = t.filter(x => x.n === 'shader_compile' && x.a > T1).sort((x, y) => x.a - y.a).map(x => { const enc = t.filter(y => y.k === x.k && y.a <= x.a && y.b >= x.b).map(y => y.n); return { t: (x.a - T1) / 1000, ms: (x.b - x.a) / 1000, de: enc.includes('RendererMainThread') ? 'lienzo 2D' : enc.includes('RendererRasterWorker') ? 'panel HTML' : enc.some(n => /Browser/.test(n)) ? 'navegador' : 'componer' }; });
  if (TODO) { const T0 = ev.filter(e => e.name === 'px-carga').at(0).ts, l = t.filter(x => x.n === 'shader_compile' && x.a > T0 && x.a <= T1).sort((x, y) => x.a - y.a); console.log('\nDurante la carga:', l.length, 'programas,', Math.round(l.reduce((n, x) => n + x.b - x.a, 0) / 1000), 'ms'); console.log(l.map(x => `${Math.round((x.a - T0) / 1000)}:${Math.round((x.b - x.a) / 1000)}`).join(' ').slice(0, 3000)); }
  const suma = {}; for (const x of c) { const s = suma[x.de] ||= [0, 0]; s[0]++; s[1] += x.ms; } console.log('\nProgramas de Chrome compilados a bordo:', c.length, JSON.stringify(Object.fromEntries(Object.entries(suma).map(([k, [n, ms]]) => [k, `${n} en ${Math.round(ms)} ms`]))));
  console.log(c.map(x => `${Math.round(x.t)}:${Math.round(x.ms)}${x.de[0]}`).join(' '));
  await b.close(); srv.close(); process.exit(0);
})();

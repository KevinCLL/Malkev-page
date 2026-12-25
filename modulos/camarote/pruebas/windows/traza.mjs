// Una primera visita a la nave con la traza de Chrome: qué hace cada hilo mientras la página está parada durante la carga.
//   node traza.mjs <nave construida> <carpeta de salida> <nombre=capa+capa…>…        desde la carpeta que contiene medidor/
//   node traza.mjs leer <carpeta> <nombre>…                                           vuelve a leer una ya grabada
// VENTANA=1 abre un Chrome con ventana: sin ella, Chrome baja a un fotograma por segundo y «pantalla quieta» no quiere decir nada.
// La traza se guarda comprimida (se abre en ui.perfetto.dev) y se lee renglón a renglón, que entera no cabe en una cadena de Node.
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import readline from 'node:readline'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [,, nave, salida, ...casos] = process.argv, H = path.resolve(process.env.MEDIDOR || 'medidor/carga'), ms = (x) => Math.round(x / 1000);
if (nave === 'leer') { for (const n of casos) await leer(n, path.join(salida, `${n}.json.gz`), JSON.parse(fs.readFileSync(path.join(salida, `${n}.sonda.json`), 'utf8'))); process.exit(0); }
const { servir } = await import(pathToFileURL(path.join(H, 'servidor.mjs'))), { chromium } = createRequire(path.join(H, 'x.mjs'))('playwright');
fs.mkdirSync(salida, { recursive: true }); const windows = process.platform === 'win32';
const CAT = (process.env.CATEGORIAS || 'toplevel,mojom,ipc,gpu,viz,cc,blink,fonts,blink.user_timing,devtools.timeline,loading,ui,v8,disabled-by-default-skia.shaders').split(',');
let puerto = 4800;
for (const caso of casos) {
  const [nombre, capas] = caso.split('='); await servir(nave, ++puerto, { encima: capas.split('+') });
  const args = ['--ignore-gpu-blocklist', ...(windows ? ['--use-angle=d3d11-warp'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  const b = await chromium.launch({ headless: !process.env.VENTANA, args, ...(windows ? { channel: 'chrome' } : {}) }), c = await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' }), p = await c.newPage();
  await p.addInitScript(() => { window.__punto = true; window.__cero = performance.mark('cero').startTime; }); await p.addInitScript({ path: path.join(H, 'sonda.js') });
  await p.addInitScript(() => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); } catch { /* sin almacén */ } });
  if (process.env.THREE) await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(process.env.THREE, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  const cdp = await b.newBrowserCDPSession(), fichero = path.join(salida, `${nombre}.json.gz`);
  await cdp.send('Tracing.start', { traceConfig: { recordMode: 'recordUntilFull', traceBufferSizeInKb: 1200000, includedCategories: CAT, excludedCategories: ['*'] }, transferMode: 'ReturnAsStream', streamFormat: 'json', streamCompression: 'gzip' });
  await p.goto(`http://localhost:${puerto}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120_000 }); await p.waitForFunction(() => window.__sonda.h.loaded, null, { timeout: 120_000 }).catch(() => console.log('no acaba de montarse'));
  const S = await p.evaluate(() => ({ latidos: window.__sonda.latidos, tareas: window.__sonda.tareas, cero: window.__cero, h: window.__sonda.h })), acaba = new Promise((r) => cdp.once('Tracing.tracingComplete', r)), t0 = Date.now();
  await cdp.send('Tracing.end'); const { stream, dataLossOccurred } = await acaba, sale = fs.createWriteStream(fichero);
  for (;;) { const r = await cdp.send('IO.read', { handle: stream, size: 4 << 20 }); if (r.data) sale.write(Buffer.from(r.data, r.base64Encoded ? 'base64' : 'utf8')); if (r.eof) break; }
  await new Promise((r) => sale.end(r)); await b.close(); console.log(`\n${nombre}: traza de ${(fs.statSync(fichero).size / 1e6).toFixed(1)} MB en ${((Date.now() - t0) / 1000).toFixed(0)} s${dataLossOccurred ? ', INCOMPLETA' : ''} · módulos ${(S.h.loaded?.[0] / 1000).toFixed(1)}`);
  fs.writeFileSync(path.join(salida, `${nombre}.sonda.json`), JSON.stringify(S)); await leer(nombre, fichero, S).catch((e) => console.log(nombre, 'no se deja leer:', e.message));
}
process.exit(0);
async function leer(nombre, fichero, { latidos, tareas, cero }) {
  // primera pasada: nombres y la marca de cero; segunda, lo que cae en el rato parado
  const cada = async (f) => { for await (const l of readline.createInterface({ input: fs.createReadStream(fichero).pipe(zlib.createGunzip()), crlfDelay: Infinity })) { const a = l.indexOf('{"'), z = l.lastIndexOf('}'); if (a < 0) continue; let t = l.slice(l.startsWith('{"traceEvents"') ? l.indexOf('[') + 1 : a, z + 1); try { f(JSON.parse(t)); } catch { for (const x of t.split(/(?<=\}),(?=\{"args")/)) try { f(JSON.parse(x)); } catch { /* cabecera o cola */ } } } };
  const hilos = new Map(), procesos = new Map(); let T = null, n = 0;
  await cada((e) => { n++; if (e.ph === 'M') { if (e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); } else if (e.name === 'cero' && T === null && /user_timing/.test(e.cat)) T = e.ts - cero * 1000; });
  if (T === null) return console.log(nombre, 'sin la marca', n);
  const huecos = latidos.slice(1).map((t, i) => [latidos[i], t - latidos[i], 'sin fotogramas']).sort((x, y) => y[1] - x[1]).slice(0, 1), largas = tareas.slice().sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => [...x, 'una sola tarea']);
  console.log(`${n} sucesos · las tareas más largas: ${tareas.slice().sort((x, y) => y[1] - x[1]).slice(0, 8).map(([a, d]) => `${d} ms a los ${(a / 1000).toFixed(1)}`).join(' · ')}`);
  for (const [a, d, q] of [...largas, ...huecos]) {
    if (d < 400) continue; const A = T + a * 1000, Z = A + d * 1000; console.log(`\n══ ${nombre} · ${q}: ${(d / 1000).toFixed(1)} s, de ${(a / 1000).toFixed(1)} a ${((a + d) / 1000).toFixed(1)}`);
    const porHilo = new Map(), pilas = new Map(), sueltos = new Map(), minimo = Math.min(120e3, d * 1000 * 0.12);
    const mete = (e) => { if (e.dur < minimo || e.ts + e.dur < A - 3e5 || e.ts > Z + 1e5) return; const k = e.pid + ':' + e.tid; (porHilo.get(k) || porHilo.set(k, []).get(k)).push(e); };
    const suyos = []; await cada((e) => { const k = e.pid + ':' + e.tid; if (e.ph === 'X') { mete({ ...e, dur: e.dur || 0 }); if (e.ts > A && e.ts < Z) { const m = sueltos.get(k) || sueltos.set(k, new Map()).get(k), x = m.get(e.name) || m.set(e.name, [0, 0]).get(e.name); x[0]++; x[1] += e.dur || 0; } } else if (e.ph === 'B') (pilas.get(k) || pilas.set(k, []).get(k)).push(e); else if (e.ph === 'E') { const q = pilas.get(k)?.pop(); if (q) mete({ ...q, dur: e.ts - q.ts }); } if (/shader_compile|skia.*compile/i.test(e.name) && e.ts > A - 1e6 && e.ts < Z) suyos.push(e); });
    const datos = (e) => { const t = JSON.stringify(e.args || {}); return t.length > 2 ? ' ' + t.slice(0, 260) : ''; };
    for (const [k, l] of [...porHilo].sort((x, y) => String(procesos.get(+x[0].split(':')[0])).localeCompare(String(procesos.get(+y[0].split(':')[0]))))) {
      const g = l.sort((x, y) => x.ts - y.ts || y.dur - x.dur); console.log(`  ── ${procesos.get(+k.split(':')[0])} · ${hilos.get(k)}`); let v = /ThreadPool/.test(hilos.get(k)) ? 40 : 0;   // de los hilos de compilar basta el total
      for (let i = 0; i < g.length && v < 40; i++) { const e = g[i]; let h = 0; for (let j = 0; j < i; j++) { const q = g[j]; if (q.ts <= e.ts && q.ts + q.dur >= e.ts + e.dur) h++; } if (h > 9) continue; v++; console.log(`     ${'  '.repeat(h)}${ms(e.dur)} ms a los ${((e.ts - T) / 1e6).toFixed(2)} ${e.name}${datos(e)}`); }
      const s = [...(sueltos.get(k) || [])].filter(([, x]) => x[1] > 5e4).sort((x, y) => y[1][1] - x[1][1]).slice(0, 8); if (s.length) console.log('       en total: ' + s.map(([m, x]) => `${m} ${x[0]}× ${ms(x[1])} ms`).join(' · '));
    }
    console.log(`  programas de Chrome en ese rato: ${suyos.length}`, suyos.slice(0, 30).map((e) => `${((e.ts - T) / 1e6).toFixed(2)} (${ms(e.dur || 0)})`).join(' '));
  }
}

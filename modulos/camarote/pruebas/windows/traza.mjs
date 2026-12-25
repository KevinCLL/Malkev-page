// Una primera visita a la nave con la traza de Chrome: qué hace cada hilo mientras la pantalla de carga se queda quieta.
//   node traza.mjs <nave construida> <carpeta de salida> <nombre=capa+capa…>…        desde la carpeta que contiene medidor/
// Guarda también la traza entera, comprimida, por si hay que mirar otra cosa (se abre en ui.perfetto.dev).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [,, nave, salida, ...casos] = process.argv, H = path.resolve(process.env.MEDIDOR || 'medidor/carga'), { servir } = await import(pathToFileURL(path.join(H, 'servidor.mjs'))), { chromium } = createRequire(path.join(H, 'x.mjs'))('playwright');
fs.mkdirSync(salida, { recursive: true }); const windows = process.platform === 'win32', ms = (x) => Math.round(x / 1000);
const CAT = ['toplevel', 'ipc', 'mojom', 'gpu', 'gpu.angle', 'viz', 'cc', 'blink', 'fonts', 'blink.user_timing', 'devtools.timeline', 'browser', 'ui', 'loading', 'base', 'disabled-by-default-skia.shaders', 'disabled-by-default-skia.gpu', 'renderer.scheduler', 'sequence_manager'];
let puerto = 4800;
for (const caso of casos) {
  const [nombre, capas] = caso.split('='); await servir(nave, ++puerto, { encima: capas.split('+') });
  const args = ['--ignore-gpu-blocklist', ...(windows ? ['--use-angle=d3d11-warp'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  const b = await chromium.launch({ headless: true, args, ...(windows ? { channel: 'chrome' } : {}) }), c = await b.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' }), p = await c.newPage();
  await p.addInitScript(() => { window.__punto = true; window.__cero = performance.mark('cero').startTime; }); await p.addInitScript({ path: path.join(H, 'sonda.js') });
  await p.addInitScript(() => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: 'ultra', dinamica: false })); } catch { /* sin almacén */ } });
  if (process.env.THREE) await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(process.env.THREE, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await b.startTracing(p, { categories: CAT });
  await p.goto(`http://localhost:${puerto}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120_000 }); await p.waitForFunction(() => window.__sonda.h.loaded, null, { timeout: 120_000 }).catch(() => console.log('no acaba de montarse'));
  const { latidos, cero } = await p.evaluate(() => ({ latidos: window.__sonda.latidos, cero: window.__cero })), buf = await b.stopTracing(); await b.close();
  fs.writeFileSync(path.join(salida, `${nombre}.json.gz`), zlib.gzipSync(buf, { level: 6 })); let ev; try { ev = JSON.parse(buf.toString()).traceEvents; } catch (e) { console.log(nombre, 'la traza no cabe en memoria', buf.length, e.message); continue; }
  const hilos = new Map(), procesos = new Map(); for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); }
  const m = ev.find((e) => e.name === 'cero' && /user_timing/.test(e.cat)); if (!m) { console.log(nombre, 'sin la marca', ev.length); continue; } const T = m.ts - cero * 1000;
  const [a, d] = latidos.slice(1).map((t, i) => [latidos[i], t - latidos[i]]).sort((x, y) => y[1] - x[1])[0], A = T + a * 1000, Z = A + d * 1000; console.log(`\n══ ${nombre}: quieta ${(d / 1000).toFixed(1)} s, de ${(a / 1000).toFixed(1)} a ${((a + d) / 1000).toFixed(1)} · ${ev.length} sucesos`);
  const porHilo = new Map(), pilas = new Map(); const mete = (e) => { if (e.ts + e.dur < A - 3e5 || e.ts > Z + 1e5) return; const k = e.pid + ':' + e.tid; (porHilo.get(k) || porHilo.set(k, []).get(k)).push(e); };
  for (const e of ev.filter((e) => e.ts).sort((x, y) => x.ts - y.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') mete({ ...e, dur: e.dur || 0 }); else if (e.ph === 'B') (pilas.get(k) || pilas.set(k, []).get(k)).push(e); else if (e.ph === 'E') { const q = pilas.get(k)?.pop(); if (q) mete({ ...q, dur: e.ts - q.ts }); } }
  const datos = (e) => { const t = JSON.stringify(e.args || {}); return t.length > 2 ? ' ' + t.slice(0, 230) : ''; };
  for (const [k, l] of [...porHilo].sort((x, y) => String(procesos.get(+x[0].split(':')[0])).localeCompare(String(procesos.get(+y[0].split(':')[0]))))) {
    const grandes = l.filter((e) => e.dur >= 120e3).sort((x, y) => x.ts - y.ts || y.dur - x.dur); if (!grandes.length) continue; console.log(`  ── ${procesos.get(+k.split(':')[0])} · ${hilos.get(k)}`); let n = 0;
    for (let i = 0; i < grandes.length && n < 45; i++) { const e = grandes[i]; let h = 0; for (let j = 0; j < i; j++) { const q = grandes[j]; if (q.ts <= e.ts && q.ts + q.dur >= e.ts + e.dur) h++; } if (h > 9) continue; n++; console.log(`     ${'  '.repeat(h)}${ms(e.dur)} ms a los ${((e.ts - T) / 1e6).toFixed(2)} ${e.name}${datos(e)}`); }
  }
  // programas que Chrome compila para sus propios dibujos
  const suyos = ev.filter((e) => /shader_compile|skia.*compile/i.test(e.name) && e.ts > A - 1e6 && e.ts < Z); console.log(`  programas de Chrome en ese rato: ${suyos.length}`, suyos.slice(0, 30).map((e) => `${((e.ts - T) / 1e6).toFixed(2)} (${ms(e.dur || 0)})`).join(' '));
}

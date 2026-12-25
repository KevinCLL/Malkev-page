// Quién está ocupado, y quién parado, en todos los procesos de Chrome mientras carga la nave: página, navegador, red y tarjeta. Una traza por carga.
//
//   node pruebas/traza.mjs <carpeta de la nave[+encima…]> [--hasta sombreadores] [--min 150] [--nivel ultra] [--three <carpeta>]
//
// Por cada hilo y segundo, dos números: qué parte del segundo tuvo una tarea a medias y qué parte trabajó de verdad con procesador. Ocupado y sin
// procesador es que espera a otro o que no le toca turno. Debajo, las tareas de más de --min milisegundos de los hilos que atienden a la página.
// Cada segundo pide un hilo nuevo y un fichero pequeño, y dice cuánto tardan: así se sabe en qué momento deja de contestar Chrome.
import { abrir, servir, WINDOWS } from './navegador.mjs';

const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const hasta = op('hasta', 'sombreadores'), min = +op('min', 150), three = op('three', '');
const S = await servir(a[0].split('+'), { three }), nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage();
page.on('pageerror', e => console.log('ERROR', e.message.slice(0, 200)));
await page.addInitScript(({ nivel, windows }) => {
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  performance.setResourceTimingBufferSize(4000); performance.mark('nave-empieza');
  const P = WebGL2RenderingContext.prototype, { enable, disable, scissor, getParameter, linkProgram } = P, TIJERA = 0x0c11, vistos = new WeakSet();
  if (!windows) P.getParameter = function (q) { const v = getParameter.call(this, q); return q === 0x9246 && v ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
  P.disable = function (q) { if (q !== TIJERA) disable.call(this, q); }; P.scissor = () => {};
  const pedidos = window.__pedidos = []; P.linkProgram = function (p) { pedidos.push(performance.now()); linkProgram.call(this, p); };
  for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L.prototype.getContext; L.prototype.getContext = function (...x) { const c = g.apply(this, x); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }
  const T = window.__nuevos = [], cada = setInterval(() => {
    if (performance.now() > 60000) return clearInterval(cada);
    const n = { pide: performance.now() }; T.push(n); const w = new Worker('data:text/javascript,postMessage(performance.timeOrigin+performance.now())'); w.onmessage = e => { n.arranca = e.data - performance.timeOrigin; w.terminate(); };
    fetch('version.json?t=' + Math.round(n.pide)).then(r => r.arrayBuffer()).catch(() => {});
  }, 1000);
}, { nivel: op('nivel', 'ultra'), windows: WINDOWS });

const cdp = await nav.newBrowserCDPSession(), nombres = new Map(), procesos = new Map(), hilos = new Map(); let marca = null, cuantos = 0;
cdp.on('Tracing.dataCollected', d => {
  for (const e of d.value) {
    cuantos++; const k = e.pid + ':' + e.tid;
    if (e.ph === 'M') { if (e.name === 'thread_name') nombres.set(k, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); }
    else if (e.name === 'nave-empieza') marca = e;
    else if ((e.ph === 'X' && e.dur > 0) || e.ph === 'B' || e.ph === 'E') { if (!hilos.has(k)) hilos.set(k, []); hilos.get(k).push(e.ph === 'X' ? { t: e.ts, d: e.dur, c: e.tdur, n: e.name, x: e.args } : { t: e.ts, ph: e.ph, tt: e.tts, n: e.name, x: e.args }); }
  }
});
const categorias = op('categorias', '__metadata,toplevel,mojom,gpu,gpu.angle,blink.user_timing,ipc,loading,navigation,ServiceWorker,disk_cache,shutdown,base,sequence_manager').split(',');
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: categorias } });
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(h => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === h), hasta, { timeout: 600000, polling: 200 });
const r = await page.evaluate(() => ({ version: window.Malkevnia.unificada, nucleos: navigator.hardwareConcurrency, pedidos: window.__pedidos, nuevos: window.__nuevos, ahora: performance.now(), fases: window.Malkevnia.diagnostico.arranque.map(f => ({ ...f, fase: f.fase.trim() })), ficheros: performance.getEntriesByType('resource').filter(x => /version\.json\?t=/.test(x.name)).map(x => [x.name.replace(/.*t=/, ''), x.responseEnd - x.startTime]) }));
const fin = new Promise(ok => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); await fin; await nav.close(); S.cerrar();

const t0 = marca.ts, F = r.fases.find(f => f.fase === hasta), seg = Math.ceil((F.desde + F.ms) / 1000), s = x => (x / 1000).toFixed(2);
console.log(`nave ${r.version} · ${r.nucleos} hilos de procesador · «${hasta}» acaba a los ${s(F.desde + F.ms)} s · ${r.pedidos.length} programas, el primero a los ${s(r.pedidos[0])} s y el último a los ${s(r.pedidos.at(-1))} · ${cuantos} sucesos`);
/* ---------- de cada hilo, sus tareas de más arriba ---------- */
const filas = [];
for (const [k, l] of hilos) {
  const pila = [], todo = []; l.sort((x, y) => x.t - y.t || (y.d || 0) - (x.d || 0));
  for (const e of l) if (e.ph === 'B') pila.push(e); else if (e.ph === 'E') { const b = pila.pop(); if (b) todo.push({ t: b.t, d: e.t - b.t, c: e.tt - b.tt, n: b.n, x: b.x }); } else todo.push(e);
  todo.sort((x, y) => x.t - y.t || y.d - x.d); const arriba = []; let hastaAqui = -1;
  for (const e of todo) { if (e.t >= hastaAqui) { arriba.push(e); e.dentro = []; hastaAqui = e.t + e.d; } else arriba.at(-1).dentro.push(e); }
  const [pid] = k.split(':'), uso = Array.from({ length: seg }, () => [0, 0]);
  for (const e of arriba) for (let i = Math.max(0, Math.floor((e.t - t0) / 1e6)); i < seg && t0 + i * 1e6 < e.t + e.d; i++) { const q = Math.min(e.t + e.d, t0 + (i + 1) * 1e6) - Math.max(e.t, t0 + i * 1e6); if (q > 0) { uso[i][0] += q / 1e4; uso[i][1] += (q / e.d) * Math.min(e.c || 0, e.d) / 1e4; } }
  filas.push({ proceso: procesos.get(+pid) || '?', pid, hilo: nombres.get(k) || '?', arriba, uso, total: uso.reduce((x, y) => x + y[0], 0), proc: uso.reduce((x, y) => x + y[1], 0) });
}
// los hilos de un mismo grupo (ThreadPool…, DedicatedWorker) se suman
const grupos = new Map(); for (const f of filas) { const n = `${f.proceso} ${f.pid} · ${f.hilo.replace(/[ /]?\d+$/, '').replace(/ForegroundWorker|BackgroundWorker|SingleThread.*$/, '')}`; if (!grupos.has(n)) grupos.set(n, []); grupos.get(n).push(f); }
const tabla = [...grupos].map(([n, l]) => ({ n: n + (l.length > 1 ? ` ×${l.length}` : ''), uso: l[0].uso.map((_, i) => [l.reduce((x, f) => x + f.uso[i][0], 0), l.reduce((x, f) => x + f.uso[i][1], 0)]), l })).map(g => ({ ...g, t: g.uso.reduce((x, y) => x + y[0], 0), p: g.uso.reduce((x, y) => x + y[1], 0) })).filter(g => g.t > 40).sort((x, y) => y.t - x.t);
console.log(`\nOCUPADO/CON PROCESADOR, en % de cada segundo\n${''.padEnd(52)}${Array.from({ length: seg }, (_, i) => String(i).padStart(9)).join('')}`);
for (const g of tabla.slice(0, +op('hilos', 26))) console.log(`${g.n.slice(0, 50).padEnd(52)}${g.uso.map(([x, y]) => `${Math.round(x)}/${Math.round(y)}`.padStart(9)).join('')}`);
console.log(`${'pedir un hilo nuevo, ms'.padEnd(52)}${Array.from({ length: seg }, (_, i) => { const n = r.nuevos.find(x => Math.floor(x.pide / 1000) === i); return (n ? (n.arranca ? Math.round(n.arranca - n.pide) : 'nunca') : '—').toString().padStart(9); }).join('')}`);
console.log(`${'traer un fichero pequeño, ms'.padEnd(52)}${Array.from({ length: seg }, (_, i) => { const n = r.nuevos.find(x => Math.floor(x.pide / 1000) === i), f = n && r.ficheros.find(x => x[0] === String(Math.round(n.pide))); return (f ? Math.round(f[1]) : '—').toString().padStart(9); }).join('')}`);
console.log(`${'programas pedidos'.padEnd(52)}${Array.from({ length: seg }, (_, i) => String(r.pedidos.filter(t => Math.floor(t / 1000) === i).length).padStart(9)).join('')}`);
/* ---------- las tareas largas ---------- */
const que = e => `${e.n}${e.x?.src_func ? ` ${e.x.src_func}` : ''}${e.x?.src_file ? ` (${String(e.x.src_file).split(/[\\/]/).pop()})` : ''}${e.x?.info || e.x?.chrome_mojo_event_info ? ' ' + JSON.stringify(e.x.info || e.x.chrome_mojo_event_info).slice(0, 90) : ''}`;
for (const f of filas.filter(f => /Browser|Utility|Network|Service|GPU/i.test(f.proceso) && !/ThreadPool/.test(f.hilo)).sort((x, y) => y.total - x.total)) {
  const l = f.arriba.filter(e => e.d > min * 1000 && e.t < t0 + seg * 1e6 && e.t + e.d > t0); if (!l.length) continue;
  console.log(`\n${f.proceso} · ${f.hilo}: ${l.length} tareas de más de ${min} ms`);
  for (const e of l.slice(0, 40)) { const d = e.dentro.filter(q => q.d > e.d * .3).slice(0, 6); console.log(`${s((e.t - t0) / 1000).padStart(8)} s ${String(Math.round(e.d / 1000)).padStart(6)} ms, ${String(Math.round((e.c || 0) / 1000)).padStart(5)} con procesador  ${que(e)}${d.length ? '\n' + ' '.repeat(38) + d.map(q => `${que(q)} ${Math.round(q.d / 1000)}`).join(' › ') : ''}`); }
}
// los grupos de hilos: qué tarea tiene parado a cada uno
for (const f of filas.filter(f => /ThreadPool/.test(f.hilo) && !/GPU/.test(f.proceso)).sort((x, y) => x.proceso.localeCompare(y.proceso))) for (const e of f.arriba) if (e.d > 1e6 && e.t < t0 + seg * 1e6 && e.t + e.d > t0 + 1e6) {
  const d = e.dentro.filter(q => q.d > e.d * .3).slice(0, 5);
  console.log(`${f.proceso.slice(0, 32)} · ${f.hilo.slice(0, 34)}: ${s((e.t - t0) / 1000)} s, ${Math.round(e.d / 1000)} ms, ${Math.round((e.c || 0) / 1000)} con procesador  ${que(e)}${d.length ? ' › ' + d.map(q => `${que(q)} ${Math.round(q.d / 1000)}`).join(' › ') : ''}`);
}
// en qué se le va cada segundo al hilo de la página
const pagina = filas.find(f => f.hilo === 'CrRendererMain' && f.pid === String(marca.pid));
console.log('\nHILO DE LA PÁGINA, por tarea: ms (veces)');
for (let i = 0; i < seg; i++) {
  const m = new Map(); for (const a of pagina.arriba) for (const e of a.n.startsWith('ThreadController active') && a.dentro.length ? a.dentro.filter(q => /RunTask/.test(q.n)) : [a]) { const k = Math.floor((e.t - t0) / 1e6); if (k !== i) continue; const n = `${e.x?.src_func || e.n} (${String(e.x?.src_file || '').split(/[\\/]/).pop()})`, q = m.get(n) || [0, 0, 0]; q[0] += e.d / 1000; q[1]++; q[2] += (e.c || 0) / 1000; m.set(n, q); }
  console.log(`${String(i).padStart(4)} s  ${[...m].sort((x, y) => y[1][0] - x[1][0]).slice(0, 5).map(([k, q]) => `${k} ${Math.round(q[0])}/${Math.round(q[2])} (${q[1]})`).join(' · ')}`);
}
// de los hilos que atienden, en qué se les va el rato en total
for (const f of filas.filter(f => /^(CrBrowserMain|Chrome_IOThread|NetworkService|CrUtilityMain|CrGpuMain)$/.test(f.hilo))) {
  const m = new Map(); for (const e of f.arriba) if (e.t > t0 && e.t < t0 + seg * 1e6) { const k = que(e.dentro.find(q => /^Receive|mojo/i.test(q.n) && q.d > e.d * .5) || e); const q = m.get(k) || [0, 0, 0]; q[0] += e.d / 1000; q[1]++; q[2] = Math.max(q[2], e.d / 1000); m.set(k, q); }
  const l = [...m].sort((x, y) => y[1][0] - x[1][0]).slice(0, 12); if (l.length) console.log(`\n${f.proceso} · ${f.hilo}, en total\n` + l.map(([k, q]) => `${String(Math.round(q[0])).padStart(8)} ms en ${String(q[1]).padStart(6)}, la más larga ${String(Math.round(q[2])).padStart(6)}  ${k}`).join('\n'));
}

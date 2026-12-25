// Las tareas largas de la página mientras carga la nave: cuánto dura cada una, de qué módulo es y en qué función se va.
//
//   node pruebas/tareas.mjs <carpeta de la nave> [--encima <carpeta>] [--nivel ultra] [--min 40] [--de sala-maquinas] [--hasta sombreadores] [--linea 100] [--lento 7000] [--three <carpeta>]
//
// --encima: ficheros que se sirven en lugar de los de la nave (para probar un módulo sin construirla otra vez)
// --linea: además, cada tantos milisegundos, cuánto trabajó la página y para quién
// --hasta: la fase del arranque en la que se para (al final si no se dice); «sombreadores» se salta la vuelta por las salas, que es casi todo dibujar
// --de: enseña además, tarea a tarea, lo que pasa dentro de los ficheros cuya ruta lleva ese texto
// --total: todo el trabajo de la página, no solo el de las tareas largas, repartido por módulo; con --de, también por función
// --hilos: cuándo nace cada hilo auxiliar, cuándo contesta por primera vez y cuándo por última, y de qué fichero es; y las marcas (performance.mark) de la página
// --lento: lo que tarda en ponerse el hilo de fuera.js, para ver qué hace la sala en una máquina ahogada
// Dibuja recortado a un píxel, para que pintar por software no tape lo demás, y con la compilación en paralelo encendida, como en Windows.
import { abrir, servir, WINDOWS } from './navegador.mjs';

const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const nave = a[0], encima = a.flatMap((x, i) => (x === '--encima' ? [a[i + 1]] : [])), min = +op('min', 40), de = op('de', ''), three = op('three', '');
const S = await servir([nave, ...encima], { three });

const nav = await abrir();
const ctx = await nav.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' }), page = await ctx.newPage(), fallos = [];
page.on('pageerror', e => fallos.push(e.message.slice(0, 200)));
await page.addInitScript(({ nivel, windows }) => {
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const P = WebGL2RenderingContext.prototype, { enable, disable, scissor, getParameter } = P, TIJERA = 0x0c11, vistos = new WeakSet();
  if (!windows) P.getParameter = function (q) { const v = getParameter.call(this, q); return q === 0x9246 && v ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
  P.disable = function (q) { if (q !== TIJERA) disable.call(this, q); }; P.scissor = () => {};
  for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L.prototype.getContext; L.prototype.getContext = function (...x) { const c = g.apply(this, x); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }
}, { nivel: op('nivel', 'ultra'), windows: WINDOWS });
if (a.includes('--hilos')) await page.addInitScript(() => {
  const l = window.__hilos = [], ya = () => performance.now(), Nativo = window.Worker;
  window.Worker = class extends Nativo {
    constructor(...x) {
      super(...x); const pila = (new Error().stack || '').split('\n').slice(2), q = this.__q = { de: (pila.find(f => !/three@/.test(f)) || '').trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, ''), nace: ya(), enviados: 0, recibidos: 0, primero: 0, ultimo: 0 }; l.push(q);
      this.addEventListener('message', () => { q.recibidos++; q.primero ||= ya(); q.ultimo = ya(); });
    }
    postMessage(...x) { if (this.__q) this.__q.enviados++; return super.postMessage(...x); }
  };
});
if (op('lento', '')) await page.addInitScript(ms => { const { postMessage } = Worker.prototype; Worker.prototype.postMessage = function (m, ...x) { if (m?.tarea) setTimeout(() => postMessage.call(this, m, ...x), ms); else postMessage.call(this, m, ...x); }; }, +op('lento', ''));

const cdp = await nav.newBrowserCDPSession(), ev = [];
cdp.on('Tracing.dataCollected', d => { for (const e of d.value) if (e.name === 'RunTask' ? e.dur > min * 1000 : /^Profile|^thread_name$|^navigationStart$/.test(e.name)) ev.push(e); });
await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing', '__metadata'] } });
await page.goto(`${S.url}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120000 });
const hasta = op('hasta', 'lista'); await page.waitForFunction(h => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === h), hasta, { timeout: 600000, polling: 200 });
const res = await page.evaluate(() => { return { arranque: window.Malkevnia.diagnostico?.arranque, version: window.Malkevnia.unificada, lista: performance.now(), adelanto: window.Malkevnia.adelanto?.res?.tandas, hilos: window.__hilos || [], marcas: performance.getEntriesByType('mark').map(m => [m.name, m.startTime]) }; });
const fin = new Promise(ok => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); await fin; await nav.close(); S.cerrar();

/* ---------- a quién pertenece cada muestra ---------- */
const nav0 = ev.filter(e => e.name === 'navigationStart' && /127\.0\.0\.1/.test(e.args?.data?.documentLoaderURL || '')).pop(), pid = nav0.pid;
const hilo = ev.find(e => e.name === 'thread_name' && e.pid === pid && e.args.name === 'CrRendererMain').tid, t0 = nav0.ts;
const perfiles = new Map(), muestras = [];      // id → { nodos, t }
for (const e of ev.filter(e => /^Profile/.test(e.name) && e.pid === pid).sort((x, y) => x.ts - y.ts)) {
  let p = perfiles.get(e.id); const d = e.args.data;
  if (e.name === 'Profile') { perfiles.set(e.id, p = { nodos: new Map(), t: d.startTime, tid: e.tid }); continue; }
  if (!p || p.tid !== hilo) continue;
  for (const n of d.cpuProfile?.nodes || []) p.nodos.set(n.id, { f: n.callFrame, padre: p.nodos.get(n.parent) });
  (d.cpuProfile?.samples || []).forEach((id, i) => { const dt = d.timeDeltas[i]; p.t += dt; muestras.push({ t: p.t, dt, n: p.nodos.get(id) }); });
}
const corto = u => (u || '').replace(/^https?:\/\/[^/]+\//, '').replace(/^npm\/three@[^/]+\//, 'three/').replace(/\?.*/, '');
const nombre = n => `${n.f.functionName || '(anónima)'} ${corto(n.f.url).replace(/^modulos\//, '')}:${n.f.lineNumber + 1}`;
const duenyo = n => { for (; n; n = n.padre) { const u = corto(n.f.url); if (u && !/^three|\/three/.test(u)) return u; } return ''; };
const mod = u => /^modulos\/([^/]+)/.exec(u)?.[1] || /^(unificada|universo-3d)/.exec(u)?.[1] || (/\.html$|integracion/.test(u) ? 'nave' : u || '(navegador)');

const tareas = ev.filter(e => e.name === 'RunTask' && e.pid === pid && e.tid === hilo && e.dur > min * 1000).sort((x, y) => x.ts - y.ts).map(e => ({ d: (e.ts - t0) / 1e6, ms: e.dur / 1000, a: e.ts, b: e.ts + e.dur }));
const suma = (m, k, v) => m.set(k, (m.get(k) || 0) + v), top = (m, n) => [...m].sort((x, y) => y[1] - x[1]).slice(0, n);
console.log(`nave ${res.version} · lista a los ${(res.lista / 1000).toFixed(1)} s · ${tareas.length} tareas de más de ${min} ms, ${(tareas.reduce((s, t) => s + t.ms, 0) / 1000).toFixed(1)} s en total`);
let i = 0; const enTotal = new Map();
for (const t of tareas) {
  while (i < muestras.length && muestras[i].t < t.a) i++;
  const por = new Map(), entradas = new Map(), mias = new Map(), solas = new Map();
  for (let j = i; j < muestras.length && muestras[j].t <= t.b; j++) {
    const { n, dt } = muestras[j]; if (!n || /^\((idle|root)\)$/.test(n.f.functionName)) continue;
    const u = duenyo(n), m = mod(u); suma(por, m, dt / 1000); suma(enTotal, m, dt / 1000);
    // la función de cada módulo por la que se entró
    let e = null; for (let q = n; q; q = q.padre) if (corto(q.f.url) && !/^three/.test(corto(q.f.url)) && mod(corto(q.f.url)) !== 'unificada') e = q; if (e) suma(entradas, nombre(e), dt / 1000);
    if (de && u.includes(de)) { suma(solas, nombre(n), dt / 1000); const v = new Set(); for (let q = n; q; q = q.padre) if (corto(q.f.url).includes(de)) { const k = nombre(q); if (!v.has(k)) { v.add(k); suma(mias, k, dt / 1000); } } }
  }
  const que = l => l.map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' · ');
  console.log(`${t.d.toFixed(2).padStart(7)} s  ${t.ms.toFixed(0).padStart(5)} ms  ${que(top(por, 5).filter(x => x[1] > 3))}\n                      ${que(top(entradas, 4).filter(x => x[1] > 5))}`);
  if (mias.size && top(mias, 1)[0][1] > 8) console.log('                      dentro: ' + que(top(mias, 14)) + '\n                      sola: ' + que(top(solas, 10)));
}
// cada tantos milisegundos, qué parte del tiempo trabajó la página y para quién
if (op('linea', '')) {
  const paso = +op('linea', ''), F = new Map((res.arranque || []).map(f => [f.fase.trim(), f])), m = F.get('módulos'), casillas = new Map();
  for (const { t, dt, n } of muestras) { const k = Math.floor((t - t0) / 1000 / paso); if (!casillas.has(k)) casillas.set(k, new Map()); if (n && !/^\((idle|root)\)$/.test(n.f.functionName)) suma(casillas.get(k), /^\(program\)$/.test(n.f.functionName) ? '(navegador)' : /garbage/.test(n.f.functionName) ? '(basura)' : mod(duenyo(n)), dt / 1000); }
  console.log(`\nLÍNEA DE TIEMPO (cada ${paso} ms; módulos de ${(m.desde / 1000).toFixed(2)} a ${((m.desde + m.ms) / 1000).toFixed(2)} s)`);
  for (const [k, por] of [...casillas].sort((x, y) => x[0] - y[0])) { const s = [...por.values()].reduce((x, y) => x + y, 0); console.log(`${(k * paso / 1000).toFixed(2).padStart(6)} s ${String(Math.round(s / paso * 100)).padStart(4)} %  ${top(por, 5).filter(x => x[1] > paso * .04).map(([q, v]) => `${q} ${v.toFixed(0)}`).join(' · ')}`); }
}
if (a.includes('--total')) {
  const fin = t0 + res.lista * 1000, por = new Map(), dentro = new Map(), sola = new Map(); let todo = 0;
  for (const { t, dt, n } of muestras) {
    if (t > fin || !n || /^\((idle|root)\)$/.test(n.f.functionName)) continue; const ms = dt / 1000, u = duenyo(n); todo += ms;
    suma(por, /^\(program\)$/.test(n.f.functionName) ? '(navegador)' : /garbage/.test(n.f.functionName) ? '(basura)' : mod(u), ms);
    if (de && u.includes(de)) { suma(sola, nombre(n), ms); const v = new Set(); for (let q = n; q; q = q.padre) { const k = nombre(q); if (!v.has(k)) { v.add(k); suma(dentro, k, ms); } } }
  }
  const lista = (m, n) => top(m, n).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join('\n');
  console.log(`\nTODO EL TRABAJO DE LA PÁGINA, ${todo.toFixed(0)} ms\n${lista(por, 30)}`);
  if (de) console.log(`\n${de}, CON LO QUE LLAMA CADA FUNCIÓN\n${lista(dentro, 90)}\n\n${de}, LA FUNCIÓN SOLA\n${lista(sola, 60)}`);
}
console.log('\nEN LAS TAREAS LARGAS, POR MÓDULO\n' + top(enTotal, 24).map(([k, v]) => `${v.toFixed(0).padStart(7)} ms  ${k}`).join('\n'));
console.log('\nFASES\n' + (res.arranque || []).sort((x, y) => x.desde - y.desde).map(f => `${(f.desde / 1000).toFixed(2).padStart(7)} s  ${f.fase}${f.ms ? ` · ${f.ms} ms` : ''}`).join('\n'));
console.log('\nTANDAS DE SOMBREADORES\n' + (res.adelanto || []).map(t => `  ${t.id}: ${t.programas} programas, ${t.imagenes} imágenes, ${t.ms} ms`).join('\n'));
if (fallos.length) console.log('\nERRORES\n' + [...new Set(fallos)].join('\n'));
if (res.hilos.length) { console.log('\nHILOS AUXILIARES\n     nace  contesta   acaba  encargos'); const g = t => (t ? (t / 1000).toFixed(2) + ' s' : '—').padStart(9); for (const q of res.hilos) console.log(`${g(q.nace)}${g(q.primero)}${g(q.ultimo)}   ${String(q.recibidos).padStart(3)}/${q.enviados}   ${q.de}`); }
if (a.includes('--hilos')) for (const [n, t] of res.marcas) console.log(`${(t / 1000).toFixed(2).padStart(7)} s  · ${n}`);

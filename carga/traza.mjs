// Qué hace cada hilo de Chrome mientras la imagen está parada, durante la primera visita.
//
//   node carga/traza.mjs --nave <carpeta> --caso todo=carga/luz+carga/todo?intro=0 [--veces 2] [--nivel ultra] [--angle d3d11-warp]
//                        [--three carpeta] [--hueco 400] [--tarea 120] [--punto] [--ligera] [--ventana] [--pantalla 1280x720] [--salida carpeta]
//
// medir.mjs dice cuándo no hay fotogramas, pero no por qué: puede ser la página, que está ocupada, o Chrome, que espera a otro. Aquí se graba
// una traza de todo Chrome hasta que la nave está lista y, para cada hueco sin fotogramas, se dice qué tarea larga había en cada hilo y cuántos
// sombreadores se compilaban a la vez. Los casos se escriben como en medir.mjs. La primera línea dice qué hace Chrome con la tarjeta y qué no.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op } = parseArgs({ options: { nave: { type: 'string' }, caso: { type: 'string', multiple: true }, veces: { type: 'string', default: '1' }, nivel: { type: 'string', default: 'ultra' }, angle: { type: 'string' }, three: { type: 'string' }, hueco: { type: 'string', default: '400' }, tarea: { type: 'string', default: '120' }, puerto: { type: 'string', default: '4640' }, salida: { type: 'string' }, punto: { type: 'boolean' }, ligera: { type: 'boolean', default: false }, mudo: { type: 'boolean' }, ventana: { type: 'boolean' }, pantalla: { type: 'string', default: '640x360' } } });
const windows = process.platform === 'win32', [width, height] = op.pantalla.split('x').map(Number), aqui = import.meta.dirname, s = (ms) => (ms / 1000).toFixed(2);
const casos = op.caso.map((c, i) => { const [nombre, ...dir] = c.split('='), [rutas, consulta = 'intro=0'] = dir.join('=').split('?'); return { nombre, encima: rutas.split('+').filter(Boolean), consulta, puerto: Number(op.puerto) + i }; });
for (const c of casos) await servir(op.nave, c.puerto, { encima: c.encima });
const CATEGORIAS = ['toplevel', 'fonts', 'blink.user_timing', 'gpu', 'viz', 'cc', 'gpu.angle', 'blink', 'disabled-by-default-skia.shaders', 'disabled-by-default-devtools.timeline', 'devtools.timeline', 'audio', 'browser', 'startup', 'mojom', 'media', '__metadata'];
// --ligera: sin una por una las órdenes de OpenGL ni lo que hace la página por dentro. Pesa diez veces menos, así que no se pierden trozos ni se estorba a lo que se mide
const LIGERA = ['toplevel', 'fonts', 'blink.user_timing', 'gpu', 'viz', 'gpu.angle', 'disabled-by-default-skia.shaders', 'mojom', 'audio', '__metadata'];

async function abrir() {
  // --enable-gpu-service-tracing: en el proceso de la tarjeta, cada orden de OpenGL sale en la traza con su nombre
  const args = ['--ignore-gpu-blocklist', ...(op.ligera ? [] : ['--enable-gpu-service-tracing']), ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launch({ headless: !op.ventana, channel, args }); } catch (e) { if (!channel) throw e; }
}
let dicho = false;
for (let vez = 1; vez <= Number(op.veces); vez++) for (const caso of casos) {
  const b = await abrir(), cdp = await b.newBrowserCDPSession(), ev = [], c = await b.newContext({ viewport: { width, height }, locale: 'es-ES' }), p = await c.newPage();
  if (!dicho) { dicho = true; const { gpu } = await cdp.send('SystemInfo.getInfo'); console.log(`${b.version()} · ${gpu.auxAttributes?.glRenderer ?? '?'} · ${Object.entries(gpu.featureStatus ?? {}).map(([k, v]) => `${k}=${v}`).join(' ')}`); }
  if (op.mudo) await p.addInitScript(() => { window.__mudo = true; }); if (op.punto) await p.addInitScript(() => { window.__punto = true; });
  await p.addInitScript({ path: path.join(aqui, 'sonda.js') }); await p.addInitScript(() => performance.mark(`mk-reloj-${performance.now()}`));
  await p.addInitScript((preset) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* sin almacén */ } }, op.nivel);
  if (op.three) await c.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(op.three, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  // los sucesos llegan a cientos de miles: se guardan los que duran algo, y los nombres de los hilos. Los que se abren y se cierran por separado (B y E) se juntan
  const abiertos = new Map();
  cdp.on('Tracing.dataCollected', ({ value }) => { for (const e of value) {
    if (e.ph === 'M' || /^mk-reloj/.test(e.name) || (e.ph === 'X' && /^FontDataManager::on/.test(e.name))) ev.push(e); else if (e.ph === 'X') { if (e.dur > 1500) ev.push(e); }
    else if (e.ph === 'B') { const k = `${e.pid}/${e.tid}`; (abiertos.get(k) ?? abiertos.set(k, []).get(k)).push(e); }
    else if (e.ph === 'E') { const x = abiertos.get(`${e.pid}/${e.tid}`)?.pop(); if (x && (e.ts - x.ts > 1500 || /^FontDataManager::on/.test(x.name))) ev.push({ ...x, ph: 'X', dur: e.ts - x.ts }); }
  } });
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', bufferUsageReportingInterval: 0, traceConfig: { recordMode: 'recordUntilFull', traceBufferSizeInKb: 600000, includedCategories: op.ligera ? LIGERA : CATEGORIAS } });
  let r;
  try {
    await p.goto(`http://localhost:${caso.puerto}/index.html?${caso.consulta}`, { waitUntil: 'commit', timeout: 120_000 });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 300_000 }); r = await p.evaluate(async () => { await window.Malkevnia.preparada; const S = window.__sonda; return { lista: Math.round(performance.now()), latidos: S.latidos, pasos: S.pasos, h: S.h, sonido: S.sonido, gemelos: window.MALKEVNIA_GEMELOS ? { ...window.MALKEVNIA_GEMELOS, apuntados: undefined } : null }; });
  } catch (e) { console.log(`── ${caso.nombre} · vez ${vez}: FALLO ${e.message.split('\n')[0]}`); }
  const fin = new Promise((ok) => cdp.once('Tracing.tracingComplete', ok)); await cdp.send('Tracing.end'); const { dataLossOccurred } = await fin; await b.close(); if (!r) continue;
  if (op.salida) { fs.mkdirSync(op.salida, { recursive: true }); fs.writeFileSync(path.join(op.salida, `traza-${caso.nombre}-${vez}.json`), JSON.stringify({ r, ev })); }
  contar(caso, vez, r, ev, dataLossOccurred);
}
process.exit(0);

function contar(caso, vez, r, ev, perdida) {
  const hilos = new Map(), procesos = new Map(); for (const e of ev) if (e.ph === 'M') { if (e.name === 'thread_name') hilos.set(`${e.pid}/${e.tid}`, e.args.name); if (e.name === 'process_name') procesos.set(e.pid, e.args.name); }
  // la marca lleva escrita la hora de la página: así se casan los dos relojes. Hay una por marco; la buena es la de la página, la última antes de la nave
  const marca = ev.filter((e) => /^mk-reloj-/.test(e.name)).map((e) => e.ts / 1000 - Number(e.name.slice(9))).sort((a, b) => b - a)[0], de = (e) => e.ts / 1000 - marca;
  const X = ev.filter((e) => e.ph === 'X').map((e) => ({ t: de(e), d: e.dur / 1000, n: e.name, a: e.args, h: `${e.pid}/${e.tid}` })), por = new Map(); for (const e of X) (por.get(e.h) ?? por.set(e.h, []).get(e.h)).push(e);
  for (const l of por.values()) l.sort((a, b) => a.t - b.t || b.d - a.d);
  const llama = (h) => `${procesos.get(Number(h.split('/')[0])) ?? '?'} · ${hilos.get(h) ?? h}`;
  console.log(`\n── ${caso.nombre} · vez ${vez}: lista a los ${s(r.lista)} s${perdida ? ' · A LA TRAZA LE FALTA UN TROZO' : ''}`);
  console.log('   ' + r.pasos.filter(([, x]) => !/%/.test(x)).map(([t, x]) => `${s(t)} ${x.replace(/^Sistemas en línea: /, '')}`).join(' · ')); if (r.gemelos) console.log('   gemelos ' + JSON.stringify(r.gemelos.traza));
  if (r.sonido?.length) console.log('   sonido  ' + r.sonido.slice().sort((x, y) => x[0] - y[0]).map(([t, d, k]) => `${k} a los ${s(t)}, ${d} ms`).join(' · '));
  // los compiladores: hilos del proceso de la tarjeta que no tienen nombre propio
  const compila = X.filter((e) => /GPU/i.test(procesos.get(Number(e.h.split('/')[0])) ?? '') && /ThreadPool|Worker/.test(hilos.get(e.h) ?? '') && e.d > 5 && !/ThreadPool_|RunTask|^Task/.test(e.n));
  const huecos = r.latidos.slice(1).map((t, i) => [r.latidos[i], t - r.latidos[i]]).filter(([t, d]) => d >= Number(op.hueco) && t < r.lista);
  // las órdenes que dejan parado el hilo de la tarjeta, haya hueco o no: detrás de ellas espera todo lo demás
  const ordenes = X.filter((e) => /CrGpuMain/.test(hilos.get(e.h) ?? '') && /^TraceGLAPI::/.test(e.n) && e.d >= 40 && e.t < r.lista).sort((a, b) => a.t - b.t);
  if (ordenes.length) console.log('   órdenes que paran a la tarjeta: ' + ordenes.slice(0, 40).map((e) => `${e.n.slice(12)} ${Math.round(e.d)} ms a los ${s(e.t)}`).join(' · '));
  // los programas que Chrome prepara para pintar lo suyo: la página, los lienzos 2D y la ventana. Con Ganesh se llaman finalize y con Graphite,
  // createGraphicsPipeline. Mientras espera por uno no sale ninguna imagen, así que en plena compilación de la nave no debería hacer falta ninguno
  const suyos = X.filter((e) => /GrGLProgramBuilder::finalize|createGraphicsPipeline/.test(e.n) && e.t < r.lista).sort((x, y) => x.t - y.t);
  const paraQuien = (e) => por.get(e.h).filter((o) => o.t <= e.t && o.t + o.d >= e.t + e.d && /^Renderer|FinishPaint/.test(o.n)).at(-1)?.n.replace(/.*::/, '') ?? llama(e.h).split(' · ').at(-1);
  if (suyos.length) console.log(`   programas de Chrome para pintar: ${suyos.length}, ${Math.round(suyos.reduce((x, e) => x + e.d, 0))} ms · ` + suyos.filter((e) => e.d >= 15).slice(0, 40).map((e) => `${Math.round(e.d)} ms a los ${s(e.t)} ${paraQuien(e)}`).join(' · '));
  // Las letras que la página le pide al sistema: cada una es una pregunta a otro proceso con la página parada, y deberían haberse pedido antes (letras.js).
  // `FontDataManager` es del lado que pregunta, y dice qué familia; las que contesta de memoria no salen
  const letras = X.filter((e) => (e.a?.family_name != null ? /^FontDataManager::/.test(e.n) : e.d > 15 && /FontCache::|FontUniqueNameLookup|DWriteFontProxy|FontFallback/.test(e.n)) && e.t < r.lista).sort((x, y) => x.t - y.t);
  for (const [quien, l] of [['la página', letras.filter((e) => /CrRendererMain/.test(hilos.get(e.h) ?? ''))], ['otros hilos', letras.filter((e) => !/CrRendererMain/.test(hilos.get(e.h) ?? ''))]])
    if (l.length) console.log(`   letras que ${quien} pide al sistema: ${l.length}, ${Math.round(l.reduce((x, e) => x + e.d, 0))} ms · ` + l.slice(0, 60).map((e) => `${e.a?.family_name ?? e.n.replace(/.*::/, '')}${/Character/.test(e.n) ? ' (signo)' : ''} ${e.d.toFixed(1)}@${s(e.t)}`).join(' · '));
  for (const [t, d] of huecos) {
    console.log(`   HUECO de ${d} ms a los ${s(t)}`);
    for (const [h, l] of por) {
      const nombre = llama(h); if (/ThreadPool|Worker/.test(nombre) && !/Compositor|Raster/.test(nombre)) continue;
      const largas = l.filter((e) => e.d >= Number(op.tarea) && e.t < t + d && e.t + e.d > t); if (!largas.length) continue;
      // de cada tarea larga, la de más adentro que aún la explica
      const hojas = largas.filter((e) => !largas.some((o) => o !== e && o.t >= e.t && o.t + o.d <= e.t + e.d + 0.01 && o.d >= e.d * 0.6 && (o.t > e.t || o.d < e.d || l.indexOf(o) > l.indexOf(e))));
      // en qué se va por dentro: el tiempo propio de cada suceso, sin el de los que lleva dentro
      const propio = (e) => { const m = new Map(), pila = [], cierra = (x) => { while (pila.length && pila.at(-1).fin <= x + 0.001) { const q = pila.pop(); const y = m.get(q.n) ?? [0, 0]; y[0] += q.libre; y[1]++; m.set(q.n, y); } }; for (const o of l) { if (o.t < e.t - 0.001 || o.t + o.d > e.t + e.d + 0.001) continue; cierra(o.t); if (pila.length) pila.at(-1).libre -= o.d; pila.push({ n: o.n, fin: o.t + o.d, libre: o.d }); } cierra(Infinity); return [...m].sort((x, y) => y[1][0] - x[1][0]).slice(0, 4).map(([n, [ms, k]]) => `${n} ${Math.round(ms)} ms${k > 1 ? ` en ${k}` : ''}`).join(', '); };
      console.log(`      ${nombre}: ` + hojas.slice(0, 8).map((e) => { const fuera = largas.filter((o) => o !== e && o.t <= e.t && o.t + o.d >= e.t + e.d && l.indexOf(o) < l.indexOf(e)).map((o) => o.n); return `${Math.round(e.d)} ms a los ${s(e.t)} ${[...fuera.slice(-3), e.n].join(' › ')}${e.a && Object.keys(e.a).length ? ' ' + JSON.stringify(e.a).slice(0, 160) : ''} [${propio(e)}]`; }).join(' | '));
    }
    const suyos = compila.filter((e) => e.t < t + d && e.t + e.d > t); const puntos = [...Array(9)].map((_, i) => t + (d * (i + 0.5)) / 9).map((q) => new Set(suyos.filter((e) => e.t <= q && e.t + e.d >= q).map((e) => e.h)).size);
    console.log(`      compilando a la vez, a lo largo del hueco: ${puntos.join(' ')}   (${[...new Set(suyos.map((e) => e.n))].slice(0, 6).join(', ')})`);
  }
}

// node dev/trazas.mjs <carpeta>[,<carpeta>…] [--veces 1] [--pasos "abrir; sig; …"] [--w 240 --h 136] [--mira 3] [--min 40] [--calidad alta] [--entero] [--detalle]
// Qué se para de verdad al abrir el atlas y al viajar, sacado de la traza del propio Chrome. Pensado para Windows (dev/windows.sh), donde se ve qué compila Direct3D y a quién hace esperar.
// En cada paso, desde que empieza hasta `mira` segundos después de llegar:
//   · imagen: cuánto pasa como mucho entre dos fotogramas que salen a la pantalla (lo que se nota), y los huecos de más de `min` ms;
//   · paneles: los programas que Chrome compila para pintar y fundir los paneles de HTML, cuántos detrás de la cortina y cuántos ya a la vista (hace falta que los pinte la tarjeta:
//     en Windows siempre; en Linux, VENTANA=1 xvfb-run, y con --w 1280 --h 720 para que salga el cristal esmerilado);
//   · tarjeta: los ratos en que CrGpuMain no atiende a nadie, y por qué; · página: los ratos en que JavaScript no la suelta. Al abrir, también los de detrás de la cortina («cortina:»).
// Con varias carpetas alterna una y otra y al final da la mediana: de una máquina a otra los tiempos cambian mucho, y solo se comparan dos versiones medidas en la misma.
// Solo pinta un píxel de cada dibujo, porque sin tarjeta gráfica pintar cuesta más que todo lo demás; con --entero, la imagen completa.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url'; import { abrirNavegador } from './navegador.mjs';
const A = { _: [] }; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); A[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; } else A._.push(a[i]); }
const AQUI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RAICES = (A._[0] || AQUI).split(',').map((x) => path.resolve(x)), W = +(A.w || 240), H = +(A.h || 136), MIRA = +(A.mira || 3), MIN = +(A.min || 40), VECES = +(A.veces || 1);
const PASOS = String(A.pasos || 'abrir; sig; sig; otra; civ 4; campo; atras').split(';').map((s) => s.trim()).filter(Boolean);
const QUE = { abrir: 'abrir(v||undefined)', sig: 'visor.siguiente(1)', ant: 'visor.siguiente(-1)', otra: 'visor.otra(1)', atras: 'visor.atras()', civ: 'visor.civilizacion(+v)', lunas: 'visor.lunas(+v)', campo: 'visor.campoGravitatorio(true)', luna: 'visor.enfocarLuna(+v)', mirar: '0', ir: '(([t,s])=>visor.irA({tipo:t,seed:s||"a1"}))(v.split("--"))' };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json' }; let raiz = RAICES[0];
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), base = /^\/(lib|dev)\//.test(u) ? AQUI : raiz; fs.readFile(path.join(base, u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u)] || 'text/plain', 'cache-control': 'no-store' }); r.end(e ? '' : d); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const CATEGORIAS = ['__metadata', 'toplevel', 'gpu', 'gpu.angle', 'viz', 'cc', 'benchmark', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-skia.shaders'], tabla = new Map(), ms = (x) => Math.round(x / 1000);
async function recorre(carpeta, detalle) {
  raiz = carpeta; const b = await abrirNavegador(), p = await b.newPage({ viewport: { width: W, height: H } }), avisos = new Set();
  await p.route(/googleapis|gstatic/, (r) => r.abort()); p.on('pageerror', (e) => avisos.add('pageerror ' + e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|software WebGL|ERR_FAILED|KHR_parallel/.test(m.text())) avisos.add(m.text().slice(0, 300)); });
  await p.addInitScript((entero) => {
    const G = WebGL2RenderingContext.prototype; window.__programas = 0; { const o = G.linkProgram; G.linkProgram = function (x) { window.__programas++; return o.call(this, x); }; }
    if (entero) return; const { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = (gl) => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
    G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {}; for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
  }, !!A.entero);
  await p.goto(`http://127.0.0.1:${srv.address().port}/dev/saltos.html?calidad=${A.calidad || 'alta'}&modo=nave&via=nave`); await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
  if (detalle) console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), r = `${g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)} · ${navigator.hardwareConcurrency} hilos · compila en segundo plano: ${g.getExtension('KHR_parallel_shader_compile') ? 'sí' : 'no'}`; g.getExtension('WEBGL_lose_context')?.loseContext(); return r; }));
  for (const [i, paso] of PASOS.entries()) {
    const [o, v = ''] = paso.split(/\s+/); await b.startTracing(p, { categories: CATEGORIAS });
    const r = await p.evaluate(async ([js, v, mira]) => {
      const n0 = window.__programas; performance.mark('mx-sale'); const t0 = performance.now(); await new Function('v', 'visor', 'return ' + js)(v, window.visor); performance.mark('mx-listo'); const listo = performance.now() - t0;
      while (performance.now() - t0 < 60000 && window.visor.fase !== 'quieto') await new Promise((r) => setTimeout(r, 10)); performance.mark('mx-quieto'); const quieto = performance.now() - t0; await new Promise((r) => setTimeout(r, mira * 1000)); performance.mark('mx-fin');
      return { listo, quieto, clave: window.visor.clave, nuevos: window.__programas - n0 };
    }, [QUE[o], v, MIRA]);
    const ev = JSON.parse((await b.stopTracing()).toString()).traceEvents, hilos = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name);
    const hora = (n) => ev.filter((e) => e.name === n).pop()?.ts ?? 0, T0 = hora('mx-sale'), T1 = hora('mx-listo'), T2 = hora('mx-quieto'), T3 = hora('mx-fin'), de = (e) => hilos.get(e.pid + ':' + e.tid) || '?';
    const pilas = new Map(), todos = []; for (const e of ev.filter((e) => e.ts).sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') todos.push({ ...e, dur: e.dur || 0 }); else if (e.ph === 'B') { if (!pilas.has(k)) pilas.set(k, []); pilas.get(k).push(e); } else if (e.ph === 'E') { const q = pilas.get(k)?.pop(); if (q) todos.push({ ...q, args: { ...q.args, ...e.args }, dur: e.ts - q.ts }); } else if (e.ph === 'I' || e.ph === 'i') todos.push({ ...e, dur: 0 }); }
    if (A.crudo) fs.writeFileSync(`${A.crudo}-${i}.json`, JSON.stringify(ev));
    // desde cuándo se ve: al abrir, cuando se levanta la cortina de la nave; en lo demás, siempre
    const desde = o === 'abrir' ? T1 : T0, S = todos.filter((e) => e.ts + e.dur > T0 && e.ts < T3), sale = S.filter((e) => /SwapBuffers|DrawAndSwap/.test(e.name) && /Gpu|Viz/.test(de(e))), nombre = ['SkiaOutputSurfaceImplOnGpu::SwapBuffers', 'Display::DrawAndSwap'].find((n) => sale.some((e) => e.name === n)) || sale[0]?.name;
    const cuadros = sale.filter((e) => e.name === nombre && e.ts + e.dur > desde).map((e) => e.ts + e.dur).sort((a, b) => a - b), huecos = []; for (let i = 1; i < cuadros.length; i++) huecos.push([cuadros[i - 1], cuadros[i] - cuadros[i - 1]]); if (cuadros.length) huecos.push([cuadros.at(-1), T3 - cuadros.at(-1)]);
    const largas = (hilo) => { const l = S.filter((e) => de(e) === hilo && e.dur >= MIN * 1000).sort((a, b) => a.ts - b.ts || b.dur - a.dur), R = []; let fin = 0; for (const e of l) { if (e.ts < fin) continue; fin = e.ts + e.dur; R.push([e, l.filter((q) => q !== e && q.ts >= e.ts && q.ts + q.dur <= fin + 1)]); } return R; };
    const texto = (q) => `${q.name}${q.args?.src_func ? ' ' + q.args.src_func : ''}${q.args?.data?.functionName ? ' ' + q.args.data.functionName : ''} ${ms(q.dur)}`, cuando = (t) => (t < desde ? `cortina:${ms(t - T0)}` : t < T2 ? `${ms(t - T0)}` : `llegada+${ms(t - T2)}`), peor = (l) => Math.max(0, ...l.map(([e]) => ms(e.dur)));
    const g = largas('CrGpuMain'), j = largas('CrRendererMain'), h = huecos.filter(([, d]) => d >= MIN * 1000), sk = S.filter((e) => /^(shader_compile|createGraphicsPipeline)$/.test(e.name)), vis = sk.filter((e) => e.ts >= desde), x = { suyos: vis.length, msSuyos: vis.reduce((a, e) => a + e.dur, 0) / 1000, listo: r.listo, quieto: r.quieto, hueco: Math.max(0, ...huecos.map(([, d]) => ms(d))), tarjeta: peor(g), pagina: peor(j), saltos: h.length };
    const clave = `${i}·${paso}`; if (!tabla.has(clave)) tabla.set(clave, {}); (tabla.get(clave)[carpeta] ||= []).push(x);
    if (!detalle) continue;
    console.log(`\n■ ${paso} → ${r.clave} · listo a los ${(r.listo / 1000).toFixed(2)} s, quieto a los ${(r.quieto / 1000).toFixed(2)} s · ${r.nuevos} programas nuevos · ${cuadros.length} fotogramas en pantalla (${nombre || 'sin marcas'})`);
    if (sk.length) console.log(`  paneles: ${sk.length - vis.length} programas detrás de la cortina y ${vis.length} a la vista${vis.length ? `, ${ms(vis.reduce((a, e) => a + e.dur, 0))} ms: ${vis.map((e) => `${ms(e.dur)}@${cuando(e.ts)}`).join(' ')}` : ''}`);
    if (h.length) console.log(`  imagen parada: ${h.map(([t, d]) => `${ms(d)}@${cuando(t)}`).join(' ')}`);
    for (const [n, l] of [['tarjeta', g], ['página', j]]) if (l.length) { console.log(`  ${n}:`); for (const [e, d] of l.slice(0, 14)) console.log(`    ${ms(e.dur)}@${cuando(e.ts)} ${[e, ...d.slice(0, 7)].map(texto).join(' > ').slice(0, 420)}`); }
    const dx = S.filter((e) => /D3DCompile|CompileShader|compileToBinary|HLSL/i.test(e.name)), por = {}; for (const e of dx) (por[`${e.name} en ${de(e)}`] ||= []).push(e); if (A.detalle) for (const [k, l] of Object.entries(por)) console.log(`  ${k}: ${l.length}, ${ms(l.reduce((a, e) => a + e.dur, 0))} ms; los más largos ${l.sort((a, b) => b.dur - a.dur).slice(0, 6).map((e) => `${ms(e.dur)}@${cuando(e.ts)}`).join(' ')}`);
  }
  if (avisos.size) console.log('  avisos: ' + [...avisos].join(' | ')); await b.close();
}
for (let i = 0; i < VECES; i++) for (const c of RAICES) { if (i === 0) console.log(`\n══ ${path.basename(c)}`); await recorre(c, i === 0); }
if (VECES * RAICES.length > 1) { const med = (l, k) => Math.round(l.map((x) => x[k]).sort((a, b) => a - b)[l.length >> 1]); console.log(`\nmediana de ${VECES} (ms)`); for (const [paso, f] of tabla) console.log(`  ${paso.padEnd(12)} ` + RAICES.map((c) => { const l = f[c]; return `${path.basename(c)}: listo ${med(l, 'listo')}, imagen parada ${med(l, 'hueco')} como mucho (${med(l, 'saltos')} saltos), tarjeta ${med(l, 'tarjeta')}, paneles ${med(l, 'suyos')} (${med(l, 'msSuyos')} ms), página ${med(l, 'pagina')}`; }).join('  |  ')); }
srv.close(); process.exit(0);

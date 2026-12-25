// entrada.mjs · En qué se va el tiempo al salir de paseo desde la nave, y qué se para nada más abrirse la cortina.
//   node entrada.mjs <nave construida>[,<otra>…] [--veces 1] [--tam 1280x720] [--mira 4] [--espera 5, los segundos que se está en la esclusa] [--preset ultra] [--entero] [--detalle] [--traza f.json] [--foto f.png]
// Cada vuelta estrena perfil de navegador y entra dos veces, cerrándolo entre medias: la primera visita y la segunda, que ya tiene guardados los sombreadores.
// De cada entrada dice cuándo acaba cada parte (las marcas «paseo:…» del módulo, si las trae), cuándo se abre la cortina, cuántos programas suyos compila Chrome para pintar el casco
// (detrás de la cortina y ya a la vista) y cuánto se queda quieta la imagen después de abrirse, sacado de la traza del navegador.
// Con ventana, porque sin ella Chrome ni pinta los paneles con la tarjeta ni da los fotogramas a su ritmo: en Linux, bajo xvfb-run. En Windows usa el Chrome de la máquina con Direct3D
// (ANGLE=d3d11-warp si no hay tarjeta gráfica). Sin --entero solo pinta un píxel de cada dibujo: por software, pintar tarda más que todo lo demás.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const requiere = createRequire(import.meta.url), WIN = process.platform === 'win32', playwright = () => { for (const n of ['playwright', 'playwright-core']) try { return requiere(n); } catch { /* el otro */ } return requiere(path.join(execSync('npm root -g').toString().trim(), 'playwright')); };
const A = { _: [] }; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); A[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; } else A._.push(a[i]); }
const NAVES = (A._[0] || '.').split(',').map(x => path.resolve(x)), [W, H] = String(A.tam || '1280x720').split('x').map(Number), MIRA = +(A.mira || 4), VECES = +(A.veces || 1), MIN = +(A.min || 40);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let raiz = NAVES[0]; const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(raiz, u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(u)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? undefined : d); }); });
await new Promise(r => srv.listen(0, '127.0.0.1', r)); const PUERTO = srv.address().port;
const CATEGORIAS = ['__metadata', 'toplevel', 'gpu', 'viz', 'devtools.timeline', 'blink.user_timing', 'disabled-by-default-skia.shaders'], ms = x => Math.round(x / 1000), tabla = new Map(), PARTES = [];

const antes = ([preset, entero]) => {
  Element.prototype.requestPointerLock = function () {}; try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* sin guardar */ }
  if (entero) return; const G = WebGL2RenderingContext.prototype, { enable, disable, scissor } = G, T = 0x0C11, vistos = new WeakSet(), pon = gl => { if (!vistos.has(gl)) { vistos.add(gl); enable.call(gl, T); scissor.call(gl, 0, 0, 1, 1); } };
  G.enable = function (q) { if (q !== T) enable.call(this, q); }; G.disable = function (q) { if (q !== T) disable.call(this, q); }; G.scissor = () => {};
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'clear']) { const o = G[k]; G[k] = function (...a) { pon(this); return o.apply(this, a); }; }
};
const entrar = async mira => {
  const espera = t => new Promise(r => setTimeout(r, t)), marca = n => performance.mark('px-' + n), adelantado = performance.getEntriesByName('paseo:adelantado').length > 0; performance.clearMarks(); let listo; const modo = new Promise(r => { listo = r; }); addEventListener('malkevnia:modeready', () => listo(true), { once: true });
  marca('sale'); const t0 = performance.now(); window.__fin = window.Malkevnia.extensiones['paseo-espacial'].entrar(); const bien = await Promise.race([modo, espera(60000)]); marca('listo');
  const f = document.getElementById('fade'), t1 = performance.now(); while (+f.style.opacity > .9 && performance.now() - t1 < 8000) await espera(2); marca('abre'); await espera(mira * 1000); marca('fin');
  return { bien: !!bien, adelantado, partes: performance.getEntriesByType('mark').filter(e => /^(paseo:|px-(listo|abre))/.test(e.name)).map(e => [e.name.replace(/^paseo:|^px-/, ''), e.startTime - t0]) };
};

let abierto = null; const conTope = (p, t) => { let r; return Promise.race([p, new Promise((_, mal) => { r = setTimeout(() => { abierto?.close().catch(() => {}); mal(new Error('colgada')); }, t); })]).finally(() => clearTimeout(r)); };
async function visita(nave, perfil, n, detalle) {
  raiz = nave; const c = await playwright().chromium.launchPersistentContext(perfil, { headless: false, viewport: { width: W, height: H }, locale: 'es-ES', ...(WIN ? { channel: 'chrome' } : {}),
    args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--autoplay-policy=no-user-gesture-required', ...(WIN ? [`--use-angle=${process.env.ANGLE || 'd3d11'}`] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
  abierto = c; try {
    const p = c.pages()[0] || await c.newPage(); await p.route(/googleapis|gstatic|malkevnia\.com/, r => r.abort()); p.on('pageerror', e => console.log('   error de la página: ' + e.message.slice(0, 200)));
    await p.addInitScript(antes, [String(A.preset || 'ultra'), !!A.entero]); await p.goto(`http://127.0.0.1:${PUERTO}/index.html?intro=0`, { waitUntil: 'load', timeout: 120000 });
    await p.waitForFunction(() => window.Malkevnia?.loaded || window.Malkevnia?.preparada, null, { timeout: 180000 }); await p.evaluate(() => Promise.race([window.Malkevnia.preparada, new Promise(r => setTimeout(r, 120000))]));
    await p.click('#go'); await p.waitForFunction(() => document.getElementById('start').hidden, null, { timeout: 120000 }); await p.waitForTimeout(3000);
    await p.evaluate(() => window.Malkevnia.teleport(48, 18.4, Math.PI)); await p.waitForTimeout(+(A.espera || 5) * 1000);   // en la esclusa, un rato como el de llegar andando al traje
    const s = await c.newCDPSession(p), ev = []; s.on('Tracing.dataCollected', d => ev.push(...d.value)); await s.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: CATEGORIAS } });
    const r = await p.evaluate(entrar, MIRA), acaba = new Promise(ok => s.once('Tracing.tracingComplete', ok)); await s.send('Tracing.end'); await acaba; if (A.traza) fs.writeFileSync(String(A.traza).replace(/(\.json)?$/, `-${n}.json`), JSON.stringify({ traceEvents: ev }));
    if (detalle && A.foto) await p.screenshot({ path: A.foto });
    const hilos = new Map(); for (const e of ev) if (e.ph === 'M' && e.name === 'thread_name') hilos.set(e.pid + ':' + e.tid, e.args.name); const de = e => hilos.get(e.pid + ':' + e.tid) || '?', hora = n => ev.filter(e => e.name === 'px-' + n).pop()?.ts ?? 0, T0 = hora('sale'), T1 = hora('abre'), T2 = hora('fin');
    const pilas = new Map(), todos = []; for (const e of ev.filter(e => e.ts).sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') todos.push({ ...e, dur: e.dur || 0 }); else if (e.ph === 'B') { if (!pilas.has(k)) pilas.set(k, []); pilas.get(k).push(e); } else if (e.ph === 'E') { const q = pilas.get(k)?.pop(); if (q) todos.push({ ...q, args: { ...q.args, ...e.args }, dur: e.ts - q.ts }); } }
    const S = todos.filter(e => e.ts + e.dur > T0 && e.ts < T2), sk = S.filter(e => e.name === 'shader_compile'), vis = sk.filter(e => e.ts >= T1), sale = S.filter(e => /SwapBuffers|DrawAndSwap/.test(e.name) && /Gpu|Viz/.test(de(e))), nombre = ['SkiaOutputSurfaceImplOnGpu::SwapBuffers', 'Display::DrawAndSwap'].find(n => sale.some(e => e.name === n)) || sale[0]?.name;
    const cuadros = sale.filter(e => e.name === nombre && e.ts + e.dur > T1).map(e => e.ts + e.dur).sort((a, b) => a - b), huecos = []; let ant = T1; for (const t of cuadros) { huecos.push([ant, t - ant]); ant = t; } huecos.push([ant, T2 - ant]); const h = huecos.filter(([, d]) => d >= MIN * 1000), T = Object.fromEntries(r.partes);
    const largas = hilo => { const R = []; let fin = 0; for (const e of S.filter(e => de(e) === hilo && e.dur >= MIN * 1000).sort((a, b) => a.ts - b.ts || b.dur - a.dur)) { if (e.ts < fin) continue; fin = e.ts + e.dur; R.push(e); } return R; };
    const x = { visita: n, abre: T.abre, listo: T.listo, partes: T, detras: sk.length - vis.length, msDetras: sk.filter(e => e.ts < T1).reduce((a, e) => a + e.dur, 0) / 1000, vista: vis.length, msVista: vis.reduce((a, e) => a + e.dur, 0) / 1000, hueco: Math.max(0, ...huecos.map(([, d]) => d / 1000)) };
    const clave = nave + '|' + n; (tabla.get(clave) || tabla.set(clave, []).get(clave)).push(x); for (const [k] of r.partes) if (!PARTES.includes(k)) PARTES.push(k);
    console.log(`■ ${path.basename(nave)} · visita ${n}${r.bien ? '' : ' · NO SE HA ABIERTO'} · se abre a los ${(x.abre / 1000).toFixed(2)} s${r.adelantado ? ', con lo adelantado en la esclusa' : ''} · Chrome compila ${x.detras} programas suyos detrás (${Math.round(x.msDetras)} ms) y ${x.vista} a la vista (${Math.round(x.msVista)} ms) · imagen parada ${h.length ? h.map(([t, d]) => `${ms(d)}@${ms(t - T1)}`).join(' ') : 'nunca más de ' + MIN + ' ms'} · ${cuadros.length} fotogramas en ${MIRA} s`);
    if (detalle) { console.log('   ' + r.partes.sort((a, b) => a[1] - b[1]).map(([k, t]) => `${k} ${Math.round(t)}`).join(' · ')); for (const [n, l] of [['tarjeta', largas('CrGpuMain')], ['página', largas('CrRendererMain')]]) if (l.length) console.log(`   ${n} ocupada (ms@desde que se pulsa): ` + l.map(e => `${ms(e.dur)}@${ms(e.ts - T0)}`).join(' ')); }
  } finally { await c.close(); }
}
for (let v = 0; v < VECES; v++) for (const nave of NAVES) { const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'entrada-')); try { for (const n of [1, 2]) await conTope(visita(nave, perfil, n, !!A.detalle || v === 0), 240000).catch(e => console.log(`■ ${path.basename(nave)} · visita ${n} · ${e.message.split('\n')[0]}`)); } finally { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* Windows aún lo tiene abierto */ } } }
if (VECES > 1 || NAVES.length > 1) { const med = (l, f) => { const s = l.map(f).filter(Number.isFinite).sort((a, b) => a - b); return s.length ? Math.round(s[s.length >> 1]) : '·'; }; for (const n of [1, 2]) { console.log(`\nmedianas de ${VECES}, visita ${n} (ms)`); for (const nave of NAVES) { const l = tabla.get(nave + '|' + n) || []; console.log(`  ${path.basename(nave).padEnd(14)} se abre ${med(l, x => x.abre)} · detrás ${med(l, x => x.detras)} (${med(l, x => x.msDetras)}) · a la vista ${med(l, x => x.vista)} (${med(l, x => x.msVista)}) · imagen parada ${med(l, x => x.hueco)} · ` + PARTES.map(k => `${k} ${med(l, x => x.partes[k])}`).join(', ')); } } }
srv.close(); process.exit(0);

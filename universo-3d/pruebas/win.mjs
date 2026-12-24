// The loader and the seven worlds on a real Windows: installed Chrome, its own shader translator and Direct3D's compiler, without a graphics card (WARP draws on the processor).
// What it is for: how long each stage takes, how long the page is stopped, and which calls to the graphics process keep it waiting. Frame rates mean nothing here.
//   node win.mjs [--angle d3d11-warp] [--dir folder] case…        case = page:cores:planet[:visits]    e.g. embed.html:4:-:2  antes/embed.html:4:-
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv.splice(i, 2)[1]; };
const angle = opt('angle', process.platform === 'win32' ? 'd3d11-warp' : 'swiftshader'), dir = path.resolve(opt('dir', '.')), size = opt('size', '480x270').split('x').map(Number), cases = argv.length ? argv : ['embed.html:4:-:2'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(e ? '' : d); }); }).listen(0);
await new Promise((r) => srv.on('listening', r)); const base = `http://localhost:${srv.address().port}/`;

function probe(cores) {
  if (cores) Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => cores });
  const L = window.__L = { links: [], slow: [], stops: [], frames: [] }, now = () => performance.now(), P = WebGL2RenderingContext.prototype;
  const timed = (name, f, tag) => function (...a) { const t = now(), r = f.apply(this, a), d = now() - t; if (d > 4) L.slow.push([t, d, tag ? tag(a) : name]); return r; };
  for (const n of ['linkProgram', 'compileShader', 'getProgramInfoLog', 'getShaderInfoLog', 'getActiveUniform', 'getUniformLocation', 'texImage2D', 'texSubImage2D', 'texStorage2D', 'bufferData', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'clientWaitSync', 'getSyncParameter', 'fenceSync', 'flush', 'finish', 'readPixels', 'getParameter', 'getExtension', 'checkFramebufferStatus', 'renderbufferStorageMultisample', 'blitFramebuffer', 'getError', 'useProgram', 'generateMipmap'])
    if (P[n]) P[n] = timed(n, P[n], n === 'getParameter' ? (a) => 'getParameter ' + a[0] : null);
  P.getProgramParameter = timed('', P.getProgramParameter, (a) => ({ 0x91B1: '¿listo?', 0x8B82: '¿enlazado?', 0x8B86: 'uniformes', 0x8B89: 'atributos' }[a[1]] || 'getProgramParameter ' + a[1]));
  const link = P.linkProgram; P.linkProgram = function (p) { L.links.push(now()); return link.call(this, p); };
  let last = now(); const ch = new MessageChannel(); ch.port1.onmessage = () => { const t = now(); if (t - last > 40) L.stops.push([last, t - last]); last = t; ch.port2.postMessage(0); }; ch.port2.postMessage(0);
  let f = 0; const raf = (t) => { if (f) L.frames.push([t, t - f]); f = t; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
}
async function visit(cx, page, planet, label) {
  const pg = await cx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|404/.test(m.text())) errs.push(m.text().slice(0, 900)); });
  await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort()); await pg.goto(base + page, { waitUntil: 'load' }); await pg.waitForTimeout(700);
  const r = await pg.evaluate(async (planet) => {
    const t0 = performance.now(), at = () => Math.round(performance.now() - t0), wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = { hitos: [], mundos: [] };
    const g = document.createElement('canvas').getContext('webgl2'), dbg = g.getExtension('WEBGL_debug_renderer_info'); out.gpu = g.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : g.RENDERER) + ' · paralelo: ' + !!g.getExtension('KHR_parallel_shader_compile'); g.getExtension('WEBGL_lose_context')?.loseContext();
    const t1 = performance.now(), open = window.__open(planet); while (!window.__u) await wait(1); const u = window.__u, T = () => Math.round(performance.now() - t1); out.hitos.push(['construido', T()]);
    u.on('jump', (e) => out.hitos.push(['salto a ' + e.to, T()])); u.on('planet', (e) => out.hitos.push(['llega a ' + e.id, T()]));
    await u.ready; out.hitos.push(['ready', T()]); let ended = false; u.complete.then(() => { ended = true; out.hitos.push(['los siete', T()]); }); const done = [];
    const limit = performance.now() + 240000; while ((!ended || !out.hitos.some((h) => h[0].startsWith('llega'))) && performance.now() < limit) { const s = u._state(); for (const id of s.done || []) if (!done.includes(id)) { done.push(id); out.mundos.push([id, T()]); } await wait(30); }
    out.marcas = performance.getEntriesByType('mark').filter((m) => m.name.startsWith('universo:')).map((m) => [m.name.slice(9), Math.round(m.startTime - t1)]);
    await open; const L = window.__L, z = (l) => l.filter((x) => (x[0] ?? x) >= t1 - 5).map((x) => Array.isArray(x) ? [Math.round(x[0] - t1), Math.round(x[1]), ...x.slice(2)] : Math.round(x - t1)); out.links = z(L.links); out.slow = z(L.slow); out.stops = z(L.stops); out.frames = z(L.frames); window.__close?.(); return out; }, planet).catch((e) => ({ fallo: e.message }));
  console.log('\n### ' + label); if (r.fallo) { console.log('FALLO', r.fallo); await pg.close(); return; }
  console.log('  ' + r.gpu); console.log('  hitos    ' + r.hitos.map((x) => x.join(' ')).join(' · ')); if (r.mundos.length) console.log('  listos   ' + r.mundos.map((x) => x.join(' ')).join(' · '));
  if (r.marcas?.length) console.log('  carga    ' + r.marcas.map((x) => x.join(' ')).join(' · '));
  const cut = r.hitos.find((h) => h[0] === 'ready')[1], jump = r.hitos.find((h) => h[0].startsWith('salto'))?.[1] ?? 1e9, land = r.hitos.find((h) => h[0].startsWith('llega'))?.[1] ?? 1e9;
  const stage = (t) => t < cut ? 'antes de verse' : t < jump ? 'esperando' : t < land ? 'primer salto' : 'después';
  for (const s of ['antes de verse', 'esperando', 'primer salto', 'después']) {
    const st = r.stops.filter((x) => stage(x[0]) === s), sl = r.slow.filter((x) => stage(x[0]) === s), by = {}; for (const [, d, n] of sl) { const b = by[n] ||= [0, 0, 0]; b[0] += d; b[1]++; b[2] = Math.max(b[2], d); }
    console.log(`  ${s.padEnd(15)} enlaces ${r.links.filter((t) => stage(t) === s).length} · paradas de la página ${st.length} (${st.reduce((a, x) => a + x[1], 0)} ms, la peor ${Math.max(0, ...st.map((x) => x[1]))}) · llamadas lentas: ${Object.entries(by).sort((a, b) => b[1][0] - a[1][0]).slice(0, 8).map(([n, [t, k, m]]) => `${n} ${t} ms en ${k} (peor ${m})`).join(', ') || 'ninguna'}`);
  }
  console.log('  paradas  ' + r.stops.filter((x) => x[0] < land + 6000).slice(0, 40).map((x) => x.join('+')).join(' ')); if (errs.length) console.log('  CONSOLA  ' + [...new Set(errs)].join('\n           '));
  await pg.close();
}
async function programs(cx) {
  const pg = await cx.newPage(); await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort()); await pg.goto(base + 'embed.html', { waitUntil: 'load' });
  const r = await pg.evaluate(async () => {
    const { createUniverse } = await import('./universo.js'), stage = document.getElementById('stage'), c = stage.appendChild(document.createElement('canvas')), u = createUniverse({ canvas: c, container: stage, intro: false });   // never started: nothing else is going on
    const R = u.renderer, gl = R.getContext(), par = R.extensions.has('KHR_parallel_shader_compile'), out = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)); await u.complete;
    const rt = u.composer.renderTarget2, tiny = rt.clone(); tiny.setSize(64, 36); const round = () => { const t = performance.now(); gl.getProgramParameter(cur.program, 0x91B1); return performance.now() - t; }; let cur = null, k = 0;
    const fence = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const t = performance.now(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await wait(1); gl.deleteSync(f); return performance.now() - t; };
    for (const pass of [0, 1]) for (const s of u.planets()) {
      const w = u.scene.children.find((o) => o.position.equals(u._where(s.id))), parts = []; w.traverse((o) => { if (o.material?.isShaderMaterial && o.geometry) parts.push(o); });
      for (const o of parts) {
        const old = o.material, m = old.clone(); m.defines = { ...old.defines, ['VUELTA_' + (pass ? 'X' : 'Y') + k++]: 1 }; m.uniforms = old.uniforms; o.material = m; const vis = o.visible, fc = o.frustumCulled; o.visible = true; o.frustumCulled = false; await fence();
        const t0 = performance.now(); R.setRenderTarget(tiny); R.compile({ traverse: (f) => f(o), traverseVisible() {} }, u.camera, null); R.setRenderTarget(null); const js = performance.now() - t0; cur = [...R.properties.get(m).programs.values()][0]; const gpu = round(); const t1 = performance.now(); while (par && !gl.getProgramParameter(cur.program, 0x91B1)) await wait(4); const link = performance.now() - t1; if (pass) await wait(400);
        const t2 = performance.now(); R.debug.checkShaderErrors = false; R.setRenderTarget(tiny); R.render(o, u.camera); R.setRenderTarget(null); const draw = performance.now() - t2; const done = await fence(); out.push([s.id + (pass ? ' +400' : ''), o.type, js, gpu, link, draw, done].map((x) => typeof x === 'number' ? +x.toFixed(1) : x)); o.material = old; m.dispose(); o.visible = vis; o.frustumCulled = fc;
      } }
    return out; }).catch((e) => [['FALLO ' + e.message]]);
  console.log('\n### Cada programa por separado (ms): página al lanzarlo · proceso gráfico al lanzarlo · compilar · página al dibujarlo por primera vez · tarjeta hasta acabar'); for (const x of r) console.log('  ' + x.join(' ')); await pg.close();
}
const args = ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${angle}`, ...(angle === 'swiftshader' ? ['--use-gl=angle', '--enable-unsafe-swiftshader'] : [])];
for (const c of cases) {
  const [page, cores, planet, visits] = c.split(':'), user = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || '/tmp', 'perfil-'));   // a new profile each time: nothing compiled beforehand
  let cx = null; for (const channel of process.platform === 'win32' ? ['chrome', 'msedge'] : [undefined]) { try { cx = await chromium.launchPersistentContext(user, { channel, args, headless: true, viewport: { width: size[0], height: size[1] } }); break; } catch (e) { console.log(String(e.message).split('\n')[0]); } }
  await cx.addInitScript(probe, +cores || 0); if (c === cases[0]) console.log('Chrome', cx.browser()?.version() ?? '', '·', angle);
  if (page === 'programas') { await programs(cx); await cx.close(); continue; }
  for (let i = 0; i < +(visits || 1); i++) await visit(cx, page, planet && planet !== '-' ? planet : null, `${page} · ${cores} núcleos · ${planet || '-'} · visita ${i + 1}`);
  await cx.close();
}
srv.close(); process.exit(0);

// Cuánto procesador gasta cada módulo mientras carga la nave, y en qué se le va al camarote.   node t-cpu.mjs <nave> [preset] [veces] [módulo]
// Se mide la carga de verdad (fotogramas al ritmo del navegador, sin cinemática) con el perfilador de Chrome. Los sombreadores se compilan aquí por
// software, en el proceso de la tarjeta: lo que sale es solo lo que hace la página. El tiempo de una función incluye el de las que llama.
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright'); import http from 'http'; import fs from 'fs'; import path from 'path';
const S = '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad', [,, raiz = S + '/n19', preset = 'ultra', veces = '2', modulo = 'camarote'] = process.argv;
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }); await new Promise((r) => srv.listen(0, r));
const de = (u) => u.match(/\/modulos\/([^/]+)/)?.[1] || (/three@/.test(u) ? 'three' : u.match(/\/(unificada|universo-3d)\//)?.[1] || (u ? u.split('/').pop().split('?')[0] || 'index.html' : ''));
const suma = {}, mios = {}, lineas = {};
for (let v = 0; v < +veces; v++) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext({ viewport: { width: 320, height: 180 } }), p = await c.newPage();
  await p.route('**://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); r.fulfill({ path: path.join(S, 'cdn/three', u), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('**://fonts.googleapis.com/**', (r) => r.fulfill({ path: path.join(S, 'cdn/fuentes', /family=Caveat/.test(r.request().url()) && !/Orbitron/.test(r.request().url()) ? 'caveat.css' : 'base.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('**://fonts.gstatic.com/**', (r) => { const f = path.join(S, 'cdn/fuentes', new URL(r.request().url()).pathname.slice(1).replaceAll('/', '_')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
  await p.addInitScript((pr) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: pr, dinamica: false })); } catch {} addEventListener('malkevnia:loaded', () => { window.__ya = performance.now(); }); }, preset);
  const cdp = await c.newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
  await p.goto(`http://localhost:${srv.address().port}/index.html?intro=0`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__ya, null, { timeout: 200000 });
  const { profile } = await cdp.send('Profiler.stop'), fases = await p.evaluate(() => window.Malkevnia.diagnostico?.arranque); await b.close();
  const N = new Map(profile.nodes.map((n) => [n.id, n])), padre = new Map(); for (const n of profile.nodes) for (const h of n.children || []) padre.set(h, n.id);
  profile.samples.forEach((s, i) => {
    const ms = (profile.timeDeltas[i + 1] || 0) / 1000; let q = s; const pila = []; for (; q; q = padre.get(q)) pila.push(N.get(q).callFrame);
    if (/^\((idle|root)\)$/.test(pila[0].functionName)) return;
    // de quién es: el primer módulo que aparece yendo de la función de dentro a la de fuera, sin contar three
    const m = pila.map((f) => de(f.url)).find((x) => x && x !== 'three') || (pila[0].functionName === '(program)' ? '(navegador)' : pila[0].functionName === '(garbage collector)' ? '(basura)' : 'otros'); suma[m] = (suma[m] || 0) + ms;
    if (m !== modulo) return; const vistas = new Set();
    for (const f of pila) { if (de(f.url) !== modulo) continue; const k = `${f.functionName || 'λ'}:${f.lineNumber + 1}`; if (vistas.has(k)) continue; vistas.add(k); mios[k] = (mios[k] || 0) + ms; }
    const d = pila[0]; const k = de(d.url) === modulo ? `${d.functionName || 'λ'}:${d.lineNumber + 1}` : `${d.functionName} (${de(d.url) || 'nativa'})`; lineas[k] = (lineas[k] || 0) + ms;
  });
  const f = fases?.find((x) => x.fase.trim() === modulo), m = fases?.find((x) => x.fase.trim() === 'módulos'); console.log(`vez ${v + 1}: ${modulo} de ${f?.desde} a ${f?.desde + f?.ms} · módulos hasta ${m?.desde + m?.ms}`);
}
const lista = (o, n, min = 3) => Object.entries(o).map(([k, x]) => [k, x / +veces]).sort((a, b) => b[1] - a[1]).filter((x) => x[1] >= min).slice(0, n).map(([k, x]) => `${x.toFixed(0).padStart(6)} ms  ${k}`).join('\n');
console.log(`\npor módulo (procesador de la página hasta que está todo montado, media de ${veces})\n${lista(suma, 40)}\n\n${modulo}, con lo que llaman\n${lista(mios, 60)}\n\n${modulo}, función a función\n${lista(lineas, 40)}`); srv.close();

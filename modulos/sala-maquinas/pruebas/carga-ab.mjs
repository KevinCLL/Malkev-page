// La carga de la nave con dos o más versiones de un módulo, alternadas y con un navegador nuevo cada vez. No perfila nada: solo mira el reloj.
//
//   node pruebas/carga-ab.mjs <carpeta de la nave> <carpeta con la versión nueva> [<otra> …] [--veces 4] [--nivel ultra] [--modulo sala-maquinas] [--hasta sombreadores] [--ventana 1] [--fases 1] [--three <carpeta>]
//
// La nave puede ser la suma de varias carpetas, «base+encima», y manda la última. La carpeta nueva se pone por encima de la nave (mismas rutas: modulos/sala-maquinas/…). Saca, en mediana y mínimo: lo que tarda la fase de
// módulos, el módulo que se mira, el momento en que la nave queda lista para la vuelta por las salas, la tarea más larga de la página mientras se
// montan los módulos, lo que las tareas de más de 50 ms pasan de ahí, el rato más largo sin pintar la pantalla de carga y lo que la página espera
// parada a que conteste el sistema: la dirección de un Blob, abrir un Worker y document.fonts.check. Las del módulo que se mira y las de los demás.
// Con --hasta salas mide hasta que se puede embarcar, con la vuelta por las salas dentro; y con --ventana, que en Linux va bajo xvfb-run, cuenta también
// lo que Chrome prepara para pintar el HTML. Con --fases dice cuándo acaba cada módulo y cada fase, en mediana.
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { abrir, WINDOWS } from './navegador.mjs';

const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const [nave, ...nuevas] = a.slice(0, (a.findIndex(x => x.startsWith('--')) + 1 || a.length + 1) - 1).map(c => c.split('+').reverse()), veces = +op('veces', 4), nivel = op('nivel', 'ultra'), modulo = op('modulo', 'sala-maquinas'), hasta = op('hasta', 'sombreadores'), three = op('three', '');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const servir = carpetas => new Promise(ok => { const s = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  for (const d of carpetas) { const f = join(d, normalize(p).replace(/^(\.\.[/\\])+/, '')); if (statSync(f, { throwIfNoEntry: false })?.isFile()) { const b = readFileSync(f); r.writeHead(200, { 'content-type': TIPOS[extname(f).toLowerCase()] || 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-store' }); return r.end(b); } }
  r.writeHead(404); r.end(); }); s.listen(0, '127.0.0.1', () => ok(s)); });

async function una(carpetas) {
  const S = await servir(carpetas), nav = await abrir({ ventana: !!op('ventana', '') });
  const page = await (await nav.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage(), fallos = []; page.on('pageerror', e => fallos.push(e.message.slice(0, 200)));
  if (three) await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => r.fulfill({ path: join(three, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.addInitScript(({ nivel, windows }) => {
    try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
    const P = WebGL2RenderingContext.prototype, { enable, disable, scissor, getParameter } = P, TIJERA = 0x0c11, vistos = new WeakSet();
    if (!windows) P.getParameter = function (q) { const v = getParameter.call(this, q); return q === 0x9246 && v ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
    // pinta recortado a un píxel, para que dibujar por software no tape lo demás
    P.disable = function (q) { if (q !== TIJERA) disable.call(this, q); }; P.scissor = () => {};
    for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L.prototype.getContext; L.prototype.getContext = function (...x) { const c = g.apply(this, x); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }
    const V = window.__v = { largas: [], huecos: [] }; new PerformanceObserver(l => { for (const x of l.getEntries()) V.largas.push([x.startTime, x.duration]); }).observe({ type: 'longtask', buffered: true });
    let antes = performance.now(); const cuadro = () => { const t = performance.now(); if (t - antes > 50) V.huecos.push([antes, t - antes]); antes = t; requestAnimationFrame(cuadro); }; requestAnimationFrame(cuadro);
    V.preguntas = []; const apunta = (que, t) => V.preguntas.push([que, performance.now() - t, (new Error().stack || '').split('\n').slice(3).join(' ')]), { createObjectURL } = URL, Nativo = window.Worker;
    URL.createObjectURL = function (o) { const t = performance.now(), d = createObjectURL.call(this, o); if (/javascript/.test(o?.type || '')) apunta('dirección', t); return d; };
    window.Worker = class extends Nativo { constructor(...x) { const t = performance.now(); super(...x); apunta('hilo', t); } };
    const L = document.fonts.constructor.prototype, { check } = L; L.check = function (...x) { const t = performance.now(), v = check.apply(this, x); apunta('letras', t); return v; };
  }, { nivel, windows: WINDOWS });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  await page.goto(`http://127.0.0.1:${S.address().port}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(h => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === h), hasta, { timeout: 400000, polling: 50 });
  const trabajo = (await cdp.send('Performance.getMetrics')).metrics.find(x => x.name === 'TaskDuration').value * 1000, r = await page.evaluate(() => ({ fases: window.Malkevnia.diagnostico.arranque.map(f => ({ ...f, fase: f.fase.trim() })), v: window.__v, version: window.Malkevnia.unificada }));
  await nav.close(); S.close(); if (fallos.length) console.log('ERRORES', [...new Set(fallos)].join(' | '));
  const f = n => r.fases.find(x => x.fase === n), m = f('módulos'), fin = m.desde + m.ms, dentro = l => l.filter(([t, d]) => t + d > m.desde && t < fin).map(x => x[1]), l = dentro(r.v.largas);
  const esperando = vale => r.v.preguntas.filter(([, , pila]) => vale(pila.includes(`modulos/${modulo}/`))).reduce((s, [, ms]) => s + ms, 0);
  const F = f(hasta); return { version: r.version, fases: Object.fromEntries(r.fases.map(x => [x.fase, [x.desde, x.desde + x.ms]])), modulos: m.ms, este: f(modulo)?.ms, ultimo: Math.max(...r.fases.filter(x => f(x.fase) && x !== m && x.desde >= m.desde && x.desde < fin && x.fase !== modulo && x.fase !== hasta).map(x => x.desde + x.ms)) - m.desde, hasta: F.desde + F.ms, trabajo, larga: Math.max(0, ...l), bloqueo: l.reduce((s, d) => s + d - 50, 0), quieta: Math.max(0, ...dentro(r.v.huecos)), suyas: esperando(q => q), ajenas: esperando(q => !q) };
}
const R = [[], ...nuevas.map(() => [])], nombre = i => (i ? (nuevas.length > 1 ? nuevas[i - 1][0].split(/[\\/]/).pop() : 'nueva') : 'antes'), CAMPOS = { modulos: 'fase de módulos', este: modulo, ultimo: 'acaba el último de los demás', hasta: `hasta «${hasta}»`, trabajo: 'trabajo de la página hasta ahí', larga: 'tarea más larga', bloqueo: 'tareas, lo que pasa de 50 ms', quieta: 'más rato sin pintar', suyas: 'esperas al sistema, las suyas', ajenas: 'esperas al sistema, las demás' };
let version = ''; for (let v = 0; v < veces; v++) for (let i = 0; i < R.length; i++) { const n = v % 2 ? R.length - 1 - i : i, r = await una(n ? [...nuevas[n - 1], ...nave] : nave); version = r.version; R[n].push(r); console.log(`${nombre(n)} · ` + Object.keys(CAMPOS).map(k => `${k} ${Math.round(r[k])}`).join(' · ')); }
const med = l => { l = l.slice().sort((x, y) => x - y); return l.length % 2 ? l[l.length >> 1] : (l[l.length / 2 - 1] + l[l.length / 2]) / 2; }, celda = (l, k) => `${Math.round(med(l.map(r => r[k])))} / ${Math.round(Math.min(...l.map(r => r[k])))}${/suyas|ajenas/.test(k) ? ` / ${Math.round(Math.max(...l.map(r => r[k])))}` : ''}`;
console.log(`\nnave ${version}, ${nivel}, ${veces} veces cada una. Mediana / mínimo, en ms (y el máximo en las esperas)\n${''.padEnd(34)}${R.map((_, i) => nombre(i).padStart(16)).join('')}`);
for (const k in CAMPOS) console.log(CAMPOS[k].padEnd(34) + R.map(l => celda(l, k).padStart(16)).join(''));
if (op('fases', '')) {
  const nombres = [...new Set(R.flat().flatMap(r => Object.keys(r.fases)))], valor = (l, n, k) => { const x = l.filter(r => r.fases[n]).map(r => r.fases[n][k]); return x.length ? Math.round(med(x)) : NaN; };
  console.log(`\nCuándo empieza y acaba cada cosa, en mediana (ms desde que se abre la página)`);
  for (const n of nombres.sort((x, y) => valor(R[0], x, 1) - valor(R[0], y, 1))) console.log(n.slice(0, 33).padEnd(34) + R.map(l => `${valor(l, n, 0)} → ${valor(l, n, 1)}`.padStart(16)).join(''));
}
